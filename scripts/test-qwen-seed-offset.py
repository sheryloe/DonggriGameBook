import ast, hashlib, json, types
from pathlib import Path
source = Path("tools/local-tts-orchestrator/generate-qwen-clone.py").read_text(encoding="utf-8")
namespace = {"__file__": str(Path("tools/local-tts-orchestrator/generate-qwen-clone.py").resolve()), "__name__": "test_module"}
exec(compile(source, namespace["__file__"], "exec"), namespace)
namespace["CLONE_MODE"] = "xvec"
namespace["load_reference_manifest"] = lambda: {"references": {"npc_test": {"status": "prepared", "ref_text": "reference", "slice": "reference.wav", "slice_sha256": "a" * 64}}}
entry = {"ordinal": 1, "pointer": "CH01/event/0", "transcript_sha256": "b" * 64, "transcript": "test", "speaker_id": "npc_test", "speaker_label": "test", "chapter_id": "CH01"}
auth = {"entries": [entry], "overrides": {}, "candidate_root": Path("F:/DonggriPlatform_Asset/runtime/DonggrolGameBook/tts-orchestrator/test-fixture-never-created"), "lock": {}}
select=namespace["select_jobs"]
old_id=hashlib.sha256(f"qwen3-tts-0.6b-base|xvec|CH01/event/0|{'b'*64}|51001|{'a'*64}".encode()).hexdigest()[:20]
assert select(auth,"1")[0]["job_id"] == old_id
jobs=[select(auth,"1",offset)[0] for offset in (1000,2000,3000)]
assert len({j["job_id"] for j in jobs})==3
for selector,offset in (("999",0),("1",-1),("1",4294916130),("abc",0)):
    try: select(auth,selector,offset)
    except ValueError: pass
    else: raise AssertionError("invalid input accepted")
original_exists=Path.exists
try:
    Path.exists=lambda p: str(p).endswith(".wav.part")
    assert select(auth,"1")[0]["collision"]
finally: Path.exists=original_exists
# Exercise the real lock validation path with mocked file reads, without models or writes.
load=namespace["load_authorities"]
original_is_dir=Path.is_dir
original_is_file=Path.is_file
try:
    Path.is_dir=lambda p: True
    Path.is_file=lambda p: True
    Path.exists=lambda p: True
    def fake_json(p):
        if p==namespace["CONFIG"]: return {"engines":[{"id":namespace["ENGINE_ID"],"model_root":"fixture"}]}
        if p==namespace["LINE_LOCK"]: return {"entries":[entry]}
        raise AssertionError(str(p))
    namespace["load_json"]=fake_json
    try: load()
    except RuntimeError as err: assert "line_lock_count" in str(err)
    else: raise AssertionError("lock drift accepted")
finally: Path.exists=original_exists;Path.is_dir=original_is_dir;Path.is_file=original_is_file
print(json.dumps({"pass":True,"cases":["offset-zero-compatible","three-distinct-candidates","unknown-ordinal","negative-offset","overflow-offset","invalid-selector","partial-output-collision","lock-count-drift"],"writes":0}))
