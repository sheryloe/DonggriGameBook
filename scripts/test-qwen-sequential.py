"""CPU-only contract tests; no model imports, inference, or existing candidate writes."""
import contextlib
import hashlib
import json
import sys
import tempfile
import types
from pathlib import Path

HERE = Path(__file__).resolve().parent
FIXTURE_DIR = "\\\\?\\" + str(HERE.resolve()) if sys.platform == "win32" else str(HERE)
SOURCE = Path(sys.argv[1]) if len(sys.argv) > 1 else HERE.parent / "tools/local-tts-orchestrator/generate-qwen-clone.py"
ns = {"__file__": str(SOURCE), "__name__": "tested_qwen"}
exec(compile(SOURCE.read_text(encoding="utf-8"), str(SOURCE), "exec"), ns)
cases = []


def reject(name, action, error):
    try:
        action()
    except Exception as exc:
        assert error in str(exc), (name, str(exc))
    else:
        raise AssertionError(name)
    cases.append(name)


score = ns["transcript_scores"]("길게 싸우지 마.", "길게 싸우지 마")
assert not score["strict_exact_match"] and score["normalized_exact_match"] and score["approximate_pass"]
assert ns["transcript_scores"]("abc", "xyz")["normalized_cer"] == 1
assert ns["transcript_scores"]("", "x")["approximate_pass"] is False
assert ns["transcript_scores"]("하나 둘", "1 2")["approximate_pass"] is True
assert ns["transcript_scores"]("하나 둘", "1 2")["normalized_exact_match"] is False
cases.append("raw-normalized-approx-distinct")
original_preflight=ns["gpu_preflight"]
def refuse_gpu(): raise RuntimeError("gpu_busy_no_retry")
ns["gpu_preflight"]=refuse_gpu
reject("probe-blocked-before-torch-import",lambda:ns["mode_probe"]({}),"gpu_busy_no_retry")
ns["gpu_preflight"]=original_preflight


def gpu_run(memory="6144, 5200", processes="9872, C:\\Windows\\explorer.exe", failure=None):
    def run(args, **kwargs):
        if failure:
            raise failure
        return types.SimpleNamespace(stdout=processes if "--query-compute-apps=pid,process_name" in args else memory)
    return run


assert ns["gpu_preflight"](gpu_run())["free_mib"] == 5200
cases.append("wddm-desktop-process-not-tts")
reject("vram-pressure", lambda: ns["gpu_preflight"](gpu_run(memory="6144, 500")), "gpu_busy_no_retry")
reject("external-python-gpu-worker", lambda: ns["gpu_preflight"](gpu_run(processes="123, F:\\voice\\python.exe")), "gpu_busy_no_retry")
reject("unknown-memory", lambda: ns["gpu_preflight"](gpu_run(memory="N/A")), "gpu_memory_query_unknown")
reject("smi-failed-no-fallback", lambda: ns["gpu_preflight"](gpu_run(failure=RuntimeError("smi_failed"))), "smi_failed")
with ns["generator_lease"]():
    reject("concurrent-generator-lease", lambda: ns["generator_lease"]().__enter__(), "generator_already_running")
with ns["generator_lease"]():
    cases.append("lease-released-after-exit")

ns["CLONE_MODE"] = "xvec"
ns["load_reference_manifest"] = lambda: {"references": {"npc_test": {"status": "prepared", "ref_text": "reference", "slice": "reference.wav", "slice_sha256": "a" * 64}}}
entry = {"ordinal": 1, "pointer": "CH01/event/0", "transcript_sha256": hashlib.sha256(b"test").hexdigest(), "transcript": "test", "speaker_id": "npc_test", "speaker_label": "test", "chapter_id": "CH01"}
auth = {"entries": [entry], "overrides": {}, "candidate_root": Path("F:/DonggriPlatform_Asset/runtime/DonggrolGameBook/tts-orchestrator/never-created-tests"), "lock": {}}
old_id = hashlib.sha256(f"qwen3-tts-0.6b-base|xvec|CH01/event/0|{entry['transcript_sha256']}|51001|{'a'*64}".encode()).hexdigest()[:20]
assert ns["select_jobs"](auth,"1")[0]["job_id"] == old_id
assert len({ns["select_jobs"](auth,"1",x)[0]["job_id"] for x in (1000,2000,3000)}) == 3
cases.append("offset-zero-and-distinct-three-compatible")
reject("invalid-ordinal", lambda: ns["select_jobs"](auth,"999"), "unknown_ordinals")
reject("invalid-offset", lambda: ns["select_jobs"](auth,"1",-1), "seed_offset_out_of_range")

with tempfile.TemporaryDirectory(prefix="qwen-contract-", dir=FIXTURE_DIR) as td:
    tmp = Path(td)
    frozen = tmp / "authority.txt"
    frozen.write_text("initial")
    snapshot = {str(frozen): ns["sha256_file"](frozen)}
    frozen.write_text("changed")
    reject("authority-cas-drift", lambda: ns["verify_authorities"](snapshot), "authority_hash_drift")
    output, result = tmp / "job.wav", tmp / "job.result.json"
    job = dict(ns["select_jobs"](auth,"1")[0], output=str(output), result=str(result))
    output.with_suffix(".wav.part").write_bytes(b"partial")
    reject("partial-never-regenerated", lambda: ns["completed_candidate"](job,None), "output_partial_exists")
    output.with_suffix(".wav.part").unlink()
    output.write_bytes(b"verified-test-payload")
    reject("incomplete-pair-refused", lambda: ns["completed_candidate"](job,None), "candidate_pair_incomplete")
    metrics = {"path": str(output), "bytes": output.stat().st_size, "sha256": ns["sha256_file"](output),
               "duration_seconds":1, "sample_rate":24000, "channels":1, "peak":0.89, "clipped_samples":0,
               "leading_silence_seconds":0, "trailing_silence_seconds":0, "passed":True}
    ns["wav_metrics"] = lambda p,sf: dict(metrics)
    model = tmp / "model"
    model.mkdir()
    (model / "config.json").write_text("{}")
    ns["CONFIG"] = tmp / "config.json"
    ns["CONFIG"].write_text(json.dumps({"engines":[{"id":ns["ENGINE_ID"], "model_root":str(model)}]}))
    candidate = {**job, "schema":"donggrol.qwen_clone_result.v1", "language":"korean", "engine_id":ns["ENGINE_ID"], "status":"candidate_generated_transcript_gate_failed", "audio":metrics,
                 "asr":{"model":str(ns["ASR_HOME"]), "transcript":"test"},
                 "model":{"root":str(model),"config_sha256":ns["sha256_file"](model / "config.json")}}
    result.write_text(json.dumps(candidate))
    assert ns["completed_candidate"](job,None)["audio"]["sha256"] == metrics["sha256"]
    cases.append("completed-candidate-hash-verified-reuse")
    for key in ("seed", "spoken_text", "ref_text", "reference_slice_sha256", "text_sha256", "pointer"):
        corrupt = {**candidate,key:"wrong"}
        result.write_text(json.dumps(corrupt))
        reject("resume-drift-"+key,lambda:ns["completed_candidate"](job,None),"identity_drift")
    for key,error in (("schema","status_invalid"),("status","status_invalid"),("reference_slice","reference_path_drift"),("text","identity_drift"),("language","language_drift")):
        result.write_text(json.dumps({**candidate,key:"wrong"}))
        reject("resume-drift-"+key,lambda:ns["completed_candidate"](job,None),error)
    result.write_text(json.dumps(candidate))
    output.write_bytes(b"damaged")
    reject("candidate-audio-hash-drift",lambda:ns["completed_candidate"](job,None),"audio_hash_drift")
    output.unlink(); result.unlink()
    result.with_name(result.name + ".part").write_text("partial")
    reject("partial-result-no-generation",lambda:ns["completed_candidate"](job,None),"output_partial_exists")
    result.with_name(result.name + ".part").unlink()
    (tmp / "attempts" / ("failed-" + job["job_id"])).mkdir(parents=True)
    reject("failed-attempt-no-auto-retry",lambda:ns["completed_candidate"](job,None),"previous_attempt")

# Exercise the actual generation -> persisted checkpoint -> QA functions with fake inference only.
with tempfile.TemporaryDirectory(prefix="qwen-lifecycle-", dir=FIXTURE_DIR) as td:
    tmp = Path(td)
    model = tmp / "model"; model.mkdir(); (model / "config.json").write_text("{}")
    output = tmp / "candidates/job.wav"; output.parent.mkdir()
    job = dict(ns["select_jobs"](auth,"1")[0], output=str(output), result=str(output.with_suffix(".result.json")))
    auth2 = {"model_root":model,"candidate_root":tmp}
    lifecycle=[]
    class FakeModel:
        def get_supported_languages(self): return ["korean"]
        def generate_voice_clone(self, **kwargs):
            lifecycle.append("generate")
            return [[0.1] * 24000], 24000
        def __del__(self): lifecycle.append("qwen_released")
    cuda = types.SimpleNamespace(reset_peak_memory_stats=lambda:None,max_memory_allocated=lambda:4141*1048576,
                                max_memory_reserved=lambda:4500*1048576,empty_cache=lambda:lifecycle.append("cache_clear"))
    fake_torch = types.SimpleNamespace(cuda=cuda,set_num_threads=lambda n:None)
    sys.modules["torch"]=fake_torch; sys.modules["soundfile"]=types.SimpleNamespace()
    ns["prepare_batch"] = lambda a,s,o,sf,r:([job],[job],[],{})
    ns["gpu_preflight"] = lambda: {"free_mib":5200}
    ns["load_model"] = lambda p: FakeModel()
    ns["set_seed"] = lambda s: None
    ns["write_wav_exclusive"] = lambda p,a,r,sf:p.write_bytes(b"valid-test-audio")
    def metrics(p,sf):
        return {"path":str(p),"bytes":p.stat().st_size,"sha256":ns["sha256_file"](p),"duration_seconds":1,
                "sample_rate":24000,"channels":1,"peak":0.89,"clipped_samples":0,
                "leading_silence_seconds":0,"trailing_silence_seconds":0,"passed":True}
    ns["wav_metrics"] = metrics
    manifest=tmp/"generation.json"
    generated=ns["mode_generate"](auth2,"1",0,"APR-TEST",manifest,2,False)
    assert generated["failed_closed"]==0 and len(generated["attempts"])==1
    assert "qwen_released" in lifecycle and output.exists() is False
    cases.append("generation-checkpoint-before-qa-model-unloaded")
    ns["select_jobs"] = lambda *a:[job]
    checkpoint_file=Path(generated["attempts"][0]["attempt_wav"]).parent/"generation.json"
    checkpoint_text=checkpoint_file.read_text()
    for key,value in (("schema","broken"),("error","failed"),("asr_complete",True)):
        record=json.loads(checkpoint_text); record[key]=value; checkpoint_file.write_text(json.dumps(record))
        reject("checkpoint-reject-"+key,lambda:ns["validate_generation_manifest"](auth2,manifest,ns["sha256_file"](manifest),None),"generation_checkpoint_drift")
    checkpoint_file.write_text(checkpoint_text)
    original_manifest=manifest.read_text()
    changed=json.loads(original_manifest); changed["attempts"][0]["attempt_dir"]=str(tmp/"unapproved")
    manifest.write_text(json.dumps(changed))
    reject("checkpoint-attempt-boundary",lambda:ns["validate_generation_manifest"](auth2,manifest,ns["sha256_file"](manifest),None),"generation_attempt_directory_boundary")
    manifest.write_text(original_manifest)
    ns["asr_pipeline"] = lambda d:lifecycle.append("asr_"+d) or object()
    ns["transcribe"] = lambda *a:"test"
    batch=tmp/"qa.json"
    forbidden=tmp/"exists.json"; forbidden.write_text("preserved")
    reject("direct-apply-output-collision-before-generate",lambda:ns["mode_apply"](auth2,"1","APR-TEST",forbidden,generation_manifest=tmp/"new-generation.json"),"batch_output_collision")
    reject("direct-apply-same-output-before-generate",lambda:ns["mode_apply"](auth2,"1","APR-TEST",tmp/"same.json",generation_manifest=tmp/"same.json"),"generation_and_qa_outputs_must_differ")
    qa=ns["mode_qa"](auth2,manifest,ns["sha256_file"](manifest),"APR-TEST",batch,"cpu",2,False)
    assert qa["failed_closed"]==0 and qa["not_started"]==0
    assert output.exists() and Path(job["result"]).exists() and not Path(str(output)+".part").exists()
    assert lifecycle.index("qwen_released")<lifecycle.index("asr_cpu")
    saved=json.loads(Path(job["result"]).read_text())
    assert saved["human_listening_approved"] is False and saved["runtime_promotion_authorized"] is False
    cases.append("checkpoint-qa-cpu-atomic-final-human-gate")
    reject("qa-manifest-sha-drift",lambda:ns["validate_generation_manifest"](auth2,manifest,"0"*64,None),"generation_manifest_hash_drift")
    checkpoint=Path(generated["attempts"][0]["attempt_wav"])
    checkpoint.write_bytes(b"corrupt")
    reject("qa-checkpoint-audio-drift",lambda:ns["validate_generation_manifest"](auth2,manifest,ns["sha256_file"](manifest),None),"generation_audio_hash_or_metrics_drift")
    del sys.modules["torch"]; del sys.modules["soundfile"]

with tempfile.TemporaryDirectory(prefix="qwen-runner-", dir=FIXTURE_DIR) as td:
    tmp=Path(td)
    runner_path = SOURCE.with_name("run-qwen-sequential.py")
    runner={"__file__":str(runner_path),"__name__":"tested_runner"}
    exec(compile(runner_path.read_text(encoding="utf-8"),str(runner_path),"exec"),runner)
    runner["ROOT"]=tmp; runner["TOOL"]=tmp
    (tmp/"config.json").write_text(json.dumps({"engines":[{"id":"qwen3-tts-0.6b-base","python":sys.executable}]}))
    original_argv=sys.argv; original_run=subprocess_run=runner["subprocess"].run
    calls=[]
    def fake_run(args, **kw):
        calls.append(args)
        if "generate" in args:
            Path(args[args.index("--generation-manifest")+1]).write_text("{}")
        return types.SimpleNamespace(returncode=0)
    try:
        runner["subprocess"].run=fake_run
        sys.argv=["runner","--apply","--jobs","1","--approval","APR-TEST","--confirm-qwen-generate",
                  "--generation-manifest","relative.json","--batch-out","qa.json"]
        reject("runner-relative-output-rejected-before-model",runner["main"],"absolute_output_paths_required")
        assert len(calls)==0
        sys.argv=["runner","--apply","--jobs","1","--approval","APR-TEST","--confirm-qwen-generate",
                  "--generation-manifest",str(tmp/"generation.json"),"--batch-out",str(tmp/"qa.json")]
        assert runner["main"]()==0
        assert len(calls)==2 and calls[0][calls[0].index("--phase")+1]=="generate"
        assert calls[1][calls[1].index("--phase")+1]=="qa" and "--generation-sha256" in calls[1]
        cases.append("runner-two-serial-subprocesses")
    finally:
        sys.argv=original_argv; runner["subprocess"].run=original_run

assert not any(x in sys.modules for x in ("torch", "qwen_tts", "transformers"))
print(json.dumps({"pass":True,"cases":cases,"count":len(cases),"model_loads":0,"generation_calls":0,"candidate_writes":0}))
