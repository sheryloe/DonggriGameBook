"""r234 (rubric 42): fixed save files for every older save version the store's migrate() path knows.
The 64 migration checks of r233 all read version-8 saves. This writes one file per older version (0..7), plus two version-8 shapes that predate fields added without a version bump
(no contentRevision / interrupted fight / peak stats; and a bare envelope with the bare minimum), plus one from the future (version 9) and one with no version, into
tools/p1-lanes/measure/fixtures_r234/. Each file is a real version-8 chapter-3 save (the base) with the fields that version did not have removed, in the shape the store wrote at that version.
Field lineage (apps/part1/src/store/gameStore.ts migrate(), git history 1d6b60b / 583ac4d / ba6f622):
  v0/v1 base set (no chapterEnteredAt, missedQuestIds, questTerminalStates)      v2 + chapterEnteredAt, missedQuestIds, questTerminalStates
  v3 + questResolutionReceipts, questReceiptSchemaVersion                       v4 + evidenceArchive (+ inventoryQuarantineDiagnostics, itemRuntimeReceipts)
  v5 + safehouseRestBudgets                                                     v6 + lastChoiceReceipt, lastChoiceSequence
  v7 + equippedItems                                                            v8 + pendingTravel
Run: python -I tools/p1-lanes/measure/gen_save_fixtures_r234.py <base_v8_save.json> <outDir>
"""
import json
import sys

BASE_PATH, OUT = sys.argv[1], sys.argv[2]
base = json.load(open(BASE_PATH, encoding="utf8"))
state8 = base["state"]
assert base["version"] == 8

ADDED = {
    2: ["chapterEnteredAt", "missedQuestIds", "questTerminalStates"],
    3: ["questResolutionReceipts", "questReceiptSchemaVersion"],
    4: ["evidenceArchive", "inventoryQuarantineDiagnostics", "itemRuntimeReceipts"],
    5: ["safehouseRestBudgets"],
    6: ["lastChoiceReceipt", "lastChoiceSequence"],
    7: ["equippedItems"],
    8: ["pendingTravel"],
}
# fields the store started writing later without a version bump (merge() fills them): none of the older shapes has them
UNVERSIONED = ["lastCombatRewardReceipt", "combatRewardSequence", "chapterPeakStats", "contentRevision", "interruptedFightEventId", "interruptedFightProgress", "chapterCheckpoint"]


def shape_for(version):
    state = json.loads(json.dumps(state8))
    for added_in, keys in ADDED.items():
        if added_in > version:
            for key in keys:
                state.pop(key, None)
    for key in UNVERSIONED:
        state.pop(key, None)
    return state


def write(name, version, state):
    envelope = {"state": state}
    if version is not None:
        envelope["version"] = version
    with open(f"{OUT}/{name}.json", "w", encoding="utf8", newline="\n") as handle:
        json.dump(envelope, handle, ensure_ascii=False, separators=(",", ":"))
    print(name, "version", version, "keys", len(state))


for version in range(0, 8):
    write(f"save_v{version}", version, shape_for(version))
# version 8 as written before r209..r220 added their fields (still version 8)
write("save_v8_early", 8, shape_for(8))
# version 8 with only the pieces a very first save holds
minimal = {key: state8[key] for key in ["currentChapterId", "currentNodeId", "currentEventId", "currentScreenId", "prologueSeen", "stats", "flags", "inventory", "day", "timeBlock", "elapsedHours", "visitedNodes", "completedEvents"]}
write("save_v1_minimal", 1, minimal)
# a v1 save that predates the prologueSeen flag but has real progress
no_prologue = shape_for(1)
no_prologue.pop("prologueSeen", None)
write("save_v1_no_prologue_flag", 1, no_prologue)
# from the future and with no version at all (the safe storage must refuse both and fall back to the last good copy)
write("save_v9_future", 9, state8)
write("save_noversion", None, state8)
