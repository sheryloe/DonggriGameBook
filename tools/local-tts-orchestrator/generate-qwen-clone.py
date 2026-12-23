"""Donggrol TriVoice v1 — Qwen3-TTS 0.6B Base voice-clone generator (APR-DGB-QWEN-004/005).

Local only (HF offline), one GPU engine at a time, batch 1, fixed seeds, versioned non-overwrite candidates.
Modes:
  --probe                       load the model, print supported languages, unload (no writes)
  --prepare-references          slice each available reference to 10 s, transcribe the slice with local Whisper,
                                write reference-manifest.json (requires --confirm-prepare-references)
  --plan   --jobs canary|all|1,5,9   print the job list, check output collisions, no writes
  --apply  --jobs ... --approval APR-... --confirm-qwen-generate
                                generate candidates, mechanical QA, Whisper transcript gate, result JSON per job
Runtime promotion is never performed here.
"""
from __future__ import annotations

import argparse
import gc
import hashlib
import json
import os
import random
import re
import shutil
import csv
import io
import subprocess
from contextlib import contextmanager
import sys
import traceback
from datetime import datetime, timezone
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]
TOOL = ROOT / "tools" / "local-tts-orchestrator"
CONFIG = TOOL / "config.json"
LINE_LOCK = ROOT / "docs" / "ops" / "PART1_TTS_DIALOGUE_LINE_LOCK.json"
OVERRIDES = TOOL / "spoken-text-overrides.json"
PROFILES = TOOL / "speaker-profiles.json"
REF_DIR = ROOT / "private" / "reference" / "audio" / "voices"
REF_MANIFEST = TOOL / "reference-manifest.json"
ASR_HOME = Path(r"E:\DonggriPlatform_Asset\models\asr\openai-whisper-small\973afd24965f72e36ca33b3055d56a652f456b4d")
ENGINE_ID = "qwen3-tts-0.6b-base"
CLONE_MODE = "icl"  # icl = reference audio + ref_text continuation; xvec = speaker embedding only (no ref_text)
SEED_BASE = 51000
REF_SLICE_SECONDS = 10.0
TARGET_PEAK = 0.891250938
MIN_FREE_VRAM_MIB = 4608  # fp32 probe allocated 4141 MiB; reserve headroom, never lower to force a pass.


def sha256_file(path: Path) -> str:
    digest = hashlib.sha256()
    with path.open("rb") as handle:
        for chunk in iter(lambda: handle.read(4 * 1024 * 1024), b""):
            digest.update(chunk)
    return digest.hexdigest()


def sha256_text(text: str) -> str:
    return hashlib.sha256(text.encode("utf-8")).hexdigest()


def now_iso() -> str:
    return datetime.now(timezone.utc).isoformat()


def normalize_transcript(text: str) -> str:
    return re.sub(r"[^0-9a-z가-힣]", "", text.lower())


def load_json(path: Path) -> dict:
    return json.loads(path.read_text(encoding="utf-8"))


def write_json_exclusive(path: Path, value: dict) -> None:
    path.parent.mkdir(parents=True, exist_ok=True)
    if path.exists():
        raise RuntimeError(f"output_already_exists:{path}")
    part = path.with_name(path.name + ".part")
    with part.open("x", encoding="utf-8", newline="\n") as handle:
        json.dump(value, handle, ensure_ascii=False, indent=2)
        handle.write("\n")
    os.rename(part, path)


def write_wav_exclusive(path: Path, audio, sample_rate: int, sf, normalize: bool = True) -> None:
    import numpy as np

    path.parent.mkdir(parents=True, exist_ok=True)
    if path.exists():
        raise RuntimeError(f"output_already_exists:{path}")
    part = path.with_name(path.name + ".part")
    if part.exists():
        raise RuntimeError(f"output_partial_exists:{part}")
    array = np.asarray(audio, dtype=np.float32).reshape(-1)
    if not array.size or int(np.count_nonzero(~np.isfinite(array))):
        raise RuntimeError("invalid_waveform")
    peak = float(np.max(np.abs(array)))
    if peak <= 0:
        raise RuntimeError("silent_waveform")
    if normalize:
        array = array * (TARGET_PEAK / peak)
        fade = min(int(sample_rate * 0.005), array.size // 2)
        if fade:
            ramp = np.linspace(0.0, 1.0, fade, dtype=np.float32)
            array[:fade] *= ramp
            array[-fade:] *= ramp[::-1]
    sf.write(str(part), array, sample_rate, subtype="PCM_16", format="WAV")
    os.rename(part, path)


def wav_metrics(path: Path, sf) -> dict:
    import numpy as np

    audio, rate = sf.read(str(path), dtype="float32", always_2d=True)
    mono = audio[:, 0]
    absolute = np.abs(mono)
    active = np.flatnonzero(absolute >= 0.005)
    duration = float(len(mono) / rate)
    metrics = {
        "path": str(path),
        "bytes": path.stat().st_size,
        "sha256": sha256_file(path),
        "duration_seconds": round(duration, 3),
        "sample_rate": int(rate),
        "channels": int(audio.shape[1]),
        "peak": round(float(absolute.max()) if absolute.size else 0.0, 4),
        "clipped_samples": int(np.count_nonzero(absolute >= 0.999)),
        "leading_silence_seconds": round(float(active[0] / rate) if active.size else duration, 3),
        "trailing_silence_seconds": round(float((len(mono) - 1 - active[-1]) / rate) if active.size else duration, 3),
    }
    metrics["passed"] = bool(
        audio.shape[1] == 1
        and 0.8 <= duration <= 30.0
        and metrics["clipped_samples"] == 0
        and metrics["leading_silence_seconds"] < 1.5
        and metrics["trailing_silence_seconds"] < 2.0
    )
    return metrics


# --- authorities ---------------------------------------------------------------------------------------

def load_authorities() -> dict:
    config = load_json(CONFIG)
    engine = next((e for e in config["engines"] if e["id"] == ENGINE_ID), None)
    if not engine:
        raise RuntimeError("engine_missing_in_config")
    model_root = Path(engine["model_root"]) if engine.get("model_root") else None
    if not model_root or not model_root.is_dir() or not (model_root / "config.json").is_file():
        raise RuntimeError("qwen_model_root_not_pinned_or_missing")
    lock = load_json(LINE_LOCK)
    entries = lock["entries"]
    if len(entries) != 167:  # 2026-09-08 퀘스트 재설계 뒤 144 → 166; 2026-09-16 lane 6(WI-105 줄 분할) 166 → 167
        raise RuntimeError(f"line_lock_count:{len(entries)}")
    for entry in entries:
        if sha256_text(entry["transcript"]) != entry["transcript_sha256"]:
            raise RuntimeError(f"line_lock_hash_drift:{entry['ordinal']}")
    overrides = {row["ordinal"]: row for row in load_json(OVERRIDES)["overrides"]}
    by_ordinal = {entry["ordinal"]: entry for entry in entries}
    for ordinal, row in overrides.items():
        if by_ordinal[ordinal]["transcript_sha256"] != row["source_sha256"]:
            raise RuntimeError(f"override_source_drift:{ordinal}")
    profiles = load_json(PROFILES)
    speakers = profiles.get("speakers", profiles)
    if isinstance(speakers, dict):
        speakers = [{"speaker_id": key, **value} for key, value in speakers.items()]
    speaker_by_id = {row.get("speaker_id") or row.get("id"): row for row in speakers}
    candidate_root = Path(config["candidate_root"])
    if not candidate_root.resolve().is_relative_to(Path(r"F:\DonggriPlatform_Asset\runtime\DonggrolGameBook\tts-orchestrator").resolve()):
        raise RuntimeError("candidate_root_boundary")
    if not ASR_HOME.is_dir():
        raise RuntimeError("asr_model_missing")
    return {
        "config": config, "engine": engine, "model_root": model_root, "lock": lock, "entries": entries,
        "by_ordinal": by_ordinal, "overrides": overrides, "speakers": speaker_by_id, "candidate_root": candidate_root,
    }


def reference_file_for(speaker: dict, speaker_id: str) -> Path:
    name = speaker.get("reference") or speaker.get("reference_audio") or f"{speaker_id.replace('npc_', '')}.wav"
    return REF_DIR / Path(name).name


def load_reference_manifest() -> dict:
    if not REF_MANIFEST.is_file():
        return {"references": {}}
    return load_json(REF_MANIFEST)


# --- model helpers --------------------------------------------------------------------------------------

def offline_env() -> None:
    os.environ["HF_HUB_OFFLINE"] = "1"
    os.environ["TRANSFORMERS_OFFLINE"] = "1"
    os.environ["HF_DATASETS_OFFLINE"] = "1"


def load_model(model_root: Path):
    import torch
    from qwen_tts.inference.qwen3_tts_model import Qwen3TTSModel

    if not torch.cuda.is_available():
        raise RuntimeError("cuda_unavailable_no_fallback")
    model = Qwen3TTSModel.from_pretrained(str(model_root), device_map="cuda:0", dtype=torch.float32)
    return model


def pick_language(model) -> str | None:
    langs = model.get_supported_languages() if hasattr(model, "get_supported_languages") else None
    if not langs:
        return None
    lowered = {str(x).lower(): str(x) for x in langs}
    for key in ("korean", "ko", "kor"):
        if key in lowered:
            return lowered[key]
    return None


def set_seed(seed: int) -> None:
    import numpy as np
    import torch

    random.seed(seed)
    np.random.seed(seed)
    torch.manual_seed(seed)
    torch.cuda.manual_seed_all(seed)


def asr_pipeline(device_name: str = "cpu"):
    import torch
    from transformers import pipeline

    if device_name not in ("cpu", "cuda"):
        raise ValueError("asr_device")
    if device_name == "cuda" and not torch.cuda.is_available():
        raise RuntimeError("cuda_unavailable_no_fallback")
    device = 0 if device_name == "cuda" else -1
    return pipeline(
        "automatic-speech-recognition", model=str(ASR_HOME), tokenizer=str(ASR_HOME), feature_extractor=str(ASR_HOME),
        device=device, torch_dtype=torch.float32,
    )


def transcribe(asr, path: Path, sf) -> str:
    audio, rate = sf.read(str(path), dtype="float32", always_2d=True)
    result = asr({"array": audio[:, 0], "sampling_rate": int(rate)}, generate_kwargs={"language": "ko", "task": "transcribe"}, return_timestamps=True)
    return str(result["text"]).strip()


def authority_snapshot(auth: dict, jobs: list[dict]) -> dict:
    paths = [Path(__file__).resolve(), CONFIG, LINE_LOCK, OVERRIDES, PROFILES, REF_MANIFEST,
             auth["model_root"] / "config.json", *[Path(j["reference_slice"]) for j in jobs]]
    snapshot = {str(p): sha256_file(p) for p in dict.fromkeys(paths)}
    for job in jobs:
        if snapshot[job["reference_slice"]] != job["reference_slice_sha256"]:
            raise RuntimeError("reference_slice_hash_drift")
    return snapshot


def verify_authorities(snapshot: dict) -> None:
    for name, expected in snapshot.items():
        if sha256_file(Path(name)) != expected:
            raise RuntimeError(f"authority_hash_drift:{name}")


def gpu_preflight(run=subprocess.run) -> dict:
    def query(fields, kind="gpu"):
        result = run(["nvidia-smi", "-i", "0", f"--query-{kind}={fields}",
                      "--format=csv,noheader,nounits"], capture_output=True, text=True,
                     timeout=15, check=True)
        return list(csv.reader(io.StringIO(result.stdout.strip()), skipinitialspace=True))
    rows = query("memory.total,memory.free")
    if len(rows) != 1 or len(rows[0]) != 2:
        raise RuntimeError("gpu_memory_query_unknown")
    total, free = map(int, rows[0])
    # WDDM also lists desktop/browser processes and N/A memory; these are not TTS engines.
    workers = []
    for row in query("pid,process_name", "compute-apps"):
        if not row:
            continue
        if len(row) != 2:
            raise RuntimeError("gpu_process_query_unknown")
        pid, name = row
        if int(pid) != os.getpid() and re.search(r"(?:^|[/\\])(?:python(?:w|[0-9.]*)?|ollama|llama-server)(?:\.exe)?$", name, re.I):
            workers.append({"pid": int(pid), "process_name": name})
    report = {"total_mib": total, "free_mib": free, "minimum_free_mib": MIN_FREE_VRAM_MIB,
              "other_compute_workers": workers, "at_utc": now_iso()}
    if free < MIN_FREE_VRAM_MIB or workers:
        raise RuntimeError("gpu_busy_no_retry:" + json.dumps(report))
    return report


@contextmanager
def generator_lease():
    """Kernel-owned lease releases on process exit; no stale lock file or process termination."""
    if os.name != "nt":
        raise RuntimeError("windows_generator_lease_required")
    import ctypes
    from ctypes import wintypes
    kernel = ctypes.WinDLL("kernel32", use_last_error=True)
    kernel.CreateMutexW.argtypes = [ctypes.c_void_p, wintypes.BOOL, wintypes.LPCWSTR]
    kernel.CreateMutexW.restype = wintypes.HANDLE
    kernel.CloseHandle.argtypes = [wintypes.HANDLE]
    handle = kernel.CreateMutexW(None, False, "Local\\Donggrol-Qwen006B-serial-v1")
    if not handle:
        raise RuntimeError("generator_lease_unavailable")
    try:
        if ctypes.get_last_error() == 183:
            raise RuntimeError("generator_already_running_no_retry")
        yield
    finally:
        kernel.CloseHandle(handle)


def completed_candidate(job: dict, sf) -> dict | None:
    output, result_path = Path(job["output"]), Path(job["result"])
    part = output.with_name(output.name + ".part")
    if part.exists() or result_path.with_name(result_path.name + ".part").exists():
        raise RuntimeError("output_partial_exists")
    if not output.exists() and not result_path.exists():
        attempt_root = output.parent / "attempts"
        if attempt_root.exists() and any(attempt_root.glob("*-" + job["job_id"])):
            raise RuntimeError("previous_attempt_requires_manual_review_no_retry")
        return None
    if not output.is_file() or not result_path.is_file():
        raise RuntimeError("candidate_pair_incomplete_no_retry")
    result = load_json(result_path)
    for key in ("job_id", "clone_mode", "ordinal", "pointer", "chapter_id", "speaker_id", "text", "text_sha256",
                "spoken_text", "seed", "reference_slice_sha256", "ref_text"):
        if result.get(key) != job[key]:
            raise RuntimeError(f"completed_candidate_identity_drift:{key}")
    statuses = {"candidate_generated_pending_human_listening", "candidate_generated_transcript_gate_failed",
                "candidate_generated_mechanical_gate_failed"}
    if result.get("schema") != "donggrol.qwen_clone_result.v1" or result.get("engine_id") != ENGINE_ID or result.get("status") not in statuses:
        raise RuntimeError("completed_candidate_status_invalid")
    if sha256_text(result["text"]) != result["text_sha256"]:
        raise RuntimeError("completed_candidate_source_text_hash_drift")
    if Path(result["reference_slice"]).resolve() != Path(job["reference_slice"]).resolve():
        raise RuntimeError("completed_candidate_reference_path_drift")
    if str(result.get("language", "")).lower() not in ("korean", "ko", "kor"):
        raise RuntimeError("completed_candidate_language_drift")
    if Path(result["audio"]["path"]).resolve() != output.resolve():
        raise RuntimeError("completed_candidate_audio_path_drift")
    if sha256_file(output) != result["audio"]["sha256"]:
        raise RuntimeError("completed_candidate_audio_hash_drift")
    if result.get("asr", {}).get("model") != str(ASR_HOME) or not isinstance(result.get("asr", {}).get("transcript"), str):
        raise RuntimeError("completed_candidate_asr_incomplete")
    configured = next(e for e in load_json(CONFIG)["engines"] if e["id"] == ENGINE_ID)
    current_model = Path(configured["model_root"]).resolve()
    if Path(result.get("model", {}).get("root", "")).resolve() != current_model:
        raise RuntimeError("completed_candidate_model_root_drift")
    config_sha = sha256_file(current_model / "config.json")
    if config_sha != result.get("model", {}).get("config_sha256"):
        raise RuntimeError("completed_candidate_model_config_drift")
    current = wav_metrics(output, sf)
    for key in ("bytes", "sha256", "duration_seconds", "sample_rate", "channels", "peak", "clipped_samples",
                "leading_silence_seconds", "trailing_silence_seconds", "passed"):
        if current[key] != result["audio"][key]:
            raise RuntimeError(f"completed_candidate_metrics_drift:{key}")
    return result


def legacy_approx_normalize(text: str) -> str:
    # Preserve the established scoring policy, including its historical numeral substitution order.
    for source, target in (("하나", "1"), ("둘", "2"), ("셋", "3"), ("넷", "4"), ("다섯", "5"),
                           ("여섯", "6"), ("일곱", "7"), ("여덟", "8"), ("아홉", "9"), ("열여덟", "18"), ("열", "10")):
        text = text.replace(source, target)
    return re.sub(r"[\s.,!?…·\"'“”‘’]", "", text)


def transcript_scores(expected: str, actual: str) -> dict:
    reference, hypothesis = legacy_approx_normalize(expected), legacy_approx_normalize(actual)
    previous = list(range(len(hypothesis) + 1))
    for i, char in enumerate(reference, 1):
        current = [i]
        for j, other in enumerate(hypothesis, 1):
            current.append(min(current[-1] + 1, previous[j] + 1, previous[j - 1] + (char != other)))
        previous = current
    distance = previous[-1]
    cer = distance / len(reference) if reference else (0.0 if not hypothesis else None)
    return {"strict_exact_match": actual == expected, "normalized_exact_match": normalize_transcript(expected) == normalize_transcript(actual),
            "legacy_normalized_exact_match": reference == hypothesis,
            "approximation_policy": "legacy-numeral-and-punctuation-v1",
            "normalized_edit_distance": distance, "normalized_reference_characters": len(reference),
            "normalized_cer": cer, "approximate_threshold": 0.15,
            "approximate_pass": cer is not None and cer <= 0.15}


# --- modes -----------------------------------------------------------------------------------------------

def mode_probe(auth: dict) -> dict:
    gpu_preflight()
    import torch

    offline_env()
    model = load_model(auth["model_root"])
    languages = model.get_supported_languages() if hasattr(model, "get_supported_languages") else None
    speakers = model.get_supported_speakers() if hasattr(model, "get_supported_speakers") else None
    report = {
        "schema": "donggrol.qwen_clone_probe.v1", "model_root": str(auth["model_root"]), "device": torch.cuda.get_device_name(0),
        "torch": torch.__version__, "cuda_allocated_mib": round(torch.cuda.memory_allocated() / 1048576), "cuda_reserved_mib": round(torch.cuda.memory_reserved() / 1048576),
        "supported_languages": languages, "supported_speakers": speakers, "chosen_language": pick_language(model), "writes": 0,
    }
    del model
    gc.collect()
    torch.cuda.empty_cache()
    return report


def mode_prepare_references(auth: dict, confirm: bool) -> dict:
    import soundfile as sf

    offline_env()
    candidate_root: Path = auth["candidate_root"]
    rows = {}
    slices = []
    for speaker_id, speaker in auth["speakers"].items():
        source = reference_file_for(speaker, speaker_id)
        if not source.is_file():
            rows[speaker_id] = {"status": "missing", "source": str(source.relative_to(ROOT)).replace("\\", "/")}
            continue
        audio, rate = sf.read(str(source), dtype="float32", always_2d=True)
        mono = audio[:, 0]
        import numpy as np

        active = np.flatnonzero(np.abs(mono) >= 0.005)
        start = int(active[0]) if active.size else 0
        end = min(len(mono), start + int(rate * REF_SLICE_SECONDS))
        source_sha = sha256_file(source)
        slice_dir = candidate_root / "references" / speaker_id.replace("npc_", "") / source_sha[:16]
        slice_path = slice_dir / f"{speaker_id.replace('npc_', '')}.prompt10s.wav"
        rows[speaker_id] = {
            "status": "prepared" if confirm else "planned", "source": str(source.relative_to(ROOT)).replace("\\", "/"), "source_sha256": source_sha,
            "source_seconds": round(len(mono) / rate, 2), "slice": str(slice_path), "slice_seconds": round((end - start) / rate, 2),
            "sample_rate": int(rate), "rights": "user-confirmed(approved runtime cue)" if speaker_id == "npc_yoon_haein" else "pending-user-confirmation",
        }
        slices.append((speaker_id, slice_path, mono[start:end], int(rate)))
    if not confirm:
        return {"schema": "donggrol.qwen_reference_manifest.v1", "mode": "plan", "references": rows, "writes": 0}
    if REF_MANIFEST.exists():
        raise RuntimeError("reference_manifest_already_exists")
    for speaker_id, slice_path, array, rate in slices:
        if slice_path.exists():
            rows[speaker_id]["slice_sha256"] = sha256_file(slice_path)
            rows[speaker_id]["slice_status"] = "reused-existing"
        else:
            write_wav_exclusive(slice_path, array, rate, sf, normalize=False)
            rows[speaker_id]["slice_sha256"] = sha256_file(slice_path)
            rows[speaker_id]["slice_status"] = "written"
    asr = asr_pipeline()
    for speaker_id, slice_path, _, _ in slices:
        rows[speaker_id]["ref_text_asr"] = transcribe(asr, slice_path, sf)
        rows[speaker_id]["ref_text"] = rows[speaker_id]["ref_text_asr"]
        rows[speaker_id]["ref_text_source"] = "whisper-small-local-asr-of-slice"
    del asr
    gc.collect()
    manifest = {"schema": "donggrol.qwen_reference_manifest.v1", "prepared_at_utc": now_iso(), "slice_seconds": REF_SLICE_SECONDS, "asr_model": str(ASR_HOME), "references": rows}
    write_json_exclusive(REF_MANIFEST, manifest)
    return manifest


def select_jobs(auth: dict, selector: str, seed_offset: int = 0) -> list[dict]:
    if not isinstance(seed_offset, int) or not 0 <= seed_offset <= 4294916129:
        raise ValueError("seed_offset_out_of_range")
    manifest = load_reference_manifest()["references"]
    ready = {sid for sid, row in manifest.items() if row.get("status") == "prepared" and row.get("ref_text")}
    entries = auth["entries"]
    if selector == "canary":
        chosen, seen = [], set()
        canary_pointers = {row["pointer"] for row in auth["lock"].get("canary", [])}
        for entry in entries:
            if entry["pointer"] in canary_pointers and entry["speaker_id"] in ready:
                chosen.append(entry); seen.add(entry["speaker_id"])
        for entry in entries:
            if entry["speaker_id"] in ready and entry["speaker_id"] not in seen:
                chosen.append(entry); seen.add(entry["speaker_id"])
        selected = sorted(chosen, key=lambda e: e["ordinal"])
    elif selector == "all":
        missing = [e["ordinal"] for e in entries if e["speaker_id"] not in ready]
        if missing:
            raise RuntimeError(f"reference_not_prepared_for_ordinals:{missing}")
        selected = list(entries)
    else:
        wanted = {int(x) for x in selector.split(",") if x.strip()}
        unknown = wanted - {e["ordinal"] for e in entries}
        if unknown:
            raise ValueError(f"unknown_ordinals:{sorted(unknown)}")
        selected = [e for e in entries if e["ordinal"] in wanted]
        missing = [e["ordinal"] for e in selected if e["speaker_id"] not in ready]
        if missing:
            raise RuntimeError(f"reference_not_prepared_for_ordinals:{missing}")
    jobs = []
    engine_dir = ENGINE_ID if CLONE_MODE == "icl" else f"{ENGINE_ID}-{CLONE_MODE}"
    for entry in selected:
        ref = manifest[entry["speaker_id"]]
        spoken = auth["overrides"].get(entry["ordinal"], {}).get("spoken_text", entry["transcript"])
        seed = SEED_BASE + entry["ordinal"] + seed_offset
        job_id = hashlib.sha256(f"{ENGINE_ID}|{CLONE_MODE}|{entry['pointer']}|{entry['transcript_sha256']}|{seed}|{ref['slice_sha256']}".encode("utf-8")).hexdigest()[:20]
        out_dir = auth["candidate_root"] / entry["chapter_id"].lower() / entry["speaker_id"].replace("npc_", "") / f"{entry['ordinal']:03d}" / engine_dir
        jobs.append({
            "job_id": job_id, "seed_offset": seed_offset, "clone_mode": CLONE_MODE, "ordinal": entry["ordinal"], "pointer": entry["pointer"], "chapter_id": entry["chapter_id"], "speaker_id": entry["speaker_id"],
            "speaker_label": entry["speaker_label"], "text": entry["transcript"], "text_sha256": entry["transcript_sha256"], "spoken_text": spoken,
            "spoken_override": spoken != entry["transcript"], "seed": seed, "reference_slice": ref["slice"], "reference_slice_sha256": ref["slice_sha256"],
            "ref_text": ref["ref_text"] if CLONE_MODE == "icl" else None, "output": str(out_dir / f"{job_id}.wav"), "result": str(out_dir / f"{job_id}.result.json"),
            "collision": any((out_dir / name).exists() for name in (f"{job_id}.wav", f"{job_id}.result.json", f"{job_id}.wav.part", f"{job_id}.result.json.part")),
        })
    return jobs


def mode_plan(auth: dict, selector: str, seed_offset: int = 0) -> dict:
    jobs = select_jobs(auth, selector, seed_offset)
    return {"schema": "donggrol.qwen_clone_plan.v1", "mode": "plan", "engine_id": ENGINE_ID, "model_root": str(auth["model_root"]), "selector": selector, "jobs": len(jobs),
            "collisions": sum(1 for j in jobs if j["collision"]), "rows": jobs, "writes": 0}


def prepare_batch(auth, selector, seed_offset, sf, resume_complete):
    jobs = select_jobs(auth, selector, seed_offset)
    if not jobs:
        raise RuntimeError("no_jobs")
    snapshot = authority_snapshot(auth, jobs)
    fresh = load_authorities()
    for key in ("config", "lock", "overrides", "speakers"):
        if auth[key] != fresh[key]:
            raise RuntimeError(f"loaded_authority_drift:{key}")
    if jobs != select_jobs(fresh, selector, seed_offset):
        raise RuntimeError("loaded_job_drift")
    reused, pending = [], []
    for job in jobs:
        existing = completed_candidate(job, sf)
        if existing is None:
            pending.append(job)
        elif not resume_complete:
            raise RuntimeError("output_collision_fail_closed")
        else:
            reused.append({"ordinal": job["ordinal"], "status": existing["status"], "reused_verified": True,
                           "result": job["result"], "result_sha256": sha256_file(Path(job["result"])),
                           "output": job["output"], "sha256": existing["audio"]["sha256"]})
    return jobs, pending, reused, snapshot


def mode_generate(auth, selector, seed_offset, approval, manifest_path, cpu_threads, resume_complete):
    import soundfile as sf
    if manifest_path.exists() or manifest_path.with_name(manifest_path.name + ".part").exists():
        raise RuntimeError("generation_manifest_collision")
    jobs, pending, reused, snapshot = prepare_batch(auth, selector, seed_offset, sf, resume_complete)
    gpu = gpu_preflight() if pending else None  # before torch import or CUDA initialization
    os.environ["OMP_NUM_THREADS"] = str(cpu_threads)
    os.environ["MKL_NUM_THREADS"] = str(cpu_threads)
    offline_env()
    import torch
    torch.set_num_threads(cpu_threads)
    model_manifest = {"root": str(auth["model_root"]),
                      "files": {p.name:p.stat().st_size for p in auth["model_root"].iterdir() if p.is_file()},
                      "config_sha256": sha256_file(auth["model_root"] / "config.json")}
    report = {"schema": "donggrol.qwen_generation_batch.v1", "approval_id": approval,
              "engine_id": ENGINE_ID, "selector": selector, "seed_offset": seed_offset, "clone_mode": CLONE_MODE,
              "jobs": len(jobs), "model": model_manifest, "authority_snapshot": snapshot,
              "reused": reused, "attempts": [], "not_started": [], "failed_closed": 0,
              "gpu_preflight": gpu, "resource_policy": {"qwen_dtype": "float32", "batch_size": 1,
              "cpu_threads": cpu_threads, "asr_model_loads": 0, "reference_prompt_cache": False},
              "started_at": now_iso(), "runtime_promotion_authorized": False}
    model = None
    try:
        if pending:
            verify_authorities(snapshot)
            print(f"[QWEN] loading once; jobs={len(pending)} dtype=float32", flush=True)
            model = load_model(auth["model_root"])
            report["language"] = pick_language(model)
            torch.cuda.reset_peak_memory_stats()
        for index, job in enumerate(pending, 1):
            started = now_iso()
            attempt_id = datetime.now(timezone.utc).strftime("%Y%m%dT%H%M%S%fZ") + "-" + job["job_id"]
            attempt_dir = Path(job["output"]).parent / "attempts" / attempt_id
            row = {"job": job, "attempt_dir": str(attempt_dir), "started": started,
                   "attempt_wav": None, "metrics": None, "error": None}
            try:
                verify_authorities(snapshot)
                if any(Path(job[k]).exists() for k in ("output", "result")):
                    raise RuntimeError("output_collision_during_generation")
                attempt_dir.mkdir(parents=True, exist_ok=False)
                set_seed(job["seed"])
                print(f"[GENERATE {index}/{len(pending)}] ordinal={job['ordinal']} seed={job['seed']}", flush=True)
                wavs, sample_rate = model.generate_voice_clone(text=job["spoken_text"], language=report["language"],
                    ref_audio=job["reference_slice"], ref_text=job["ref_text"],
                    x_vector_only_mode=job["clone_mode"] == "xvec")
                if not wavs:
                    raise RuntimeError("no_audio_generated")
                attempt_wav = attempt_dir / (job["job_id"] + ".wav")
                write_wav_exclusive(attempt_wav, wavs[0], int(sample_rate), sf)
                del wavs
                row.update(attempt_wav=str(attempt_wav), metrics=wav_metrics(attempt_wav, sf),
                           peak_allocated_mib=round(torch.cuda.max_memory_allocated()/1048576),
                           peak_reserved_mib=round(torch.cuda.max_memory_reserved()/1048576))
                write_json_exclusive(attempt_dir / "generation.json", {
                    "schema": "donggrol.qwen_generation_checkpoint.v1", **row,
                    "authority_snapshot": snapshot, "model": model_manifest,
                    "language": report["language"], "generated_at": now_iso(), "asr_complete": False})
                report["attempts"].append(row)
            except Exception as exc:
                row["error"] = f"{type(exc).__name__}:{exc}"
                report["attempts"].append(row)
                report["failed_closed"] += 1
                if attempt_dir.is_dir() and not (attempt_dir / "failure.json").exists():
                    write_json_exclusive(attempt_dir / "failure.json", {**row, "traceback": traceback.format_exc()})
                print("[FAIL] " + row["error"], flush=True)
                break
            finally:
                if "wavs" in locals():
                    del wavs
    except Exception as exc:
        report["failed_closed"] += 1
        report["batch_error"] = f"{type(exc).__name__}:{exc}"
    finally:
        del model
        gc.collect()
        torch.cuda.empty_cache()
        attempted = {row["job"]["job_id"] for row in report["attempts"]}
        report["not_started"] = [job["ordinal"] for job in pending if job["job_id"] not in attempted]
        report["completed_at"] = now_iso()
        try:
            verify_authorities(snapshot)
        except Exception as exc:
            report["failed_closed"] += 1
            report["authority_error"] = str(exc)
        write_json_exclusive(manifest_path, report)
    return report


def validate_generation_manifest(auth, path, expected_sha, sf):
    if sha256_file(path) != expected_sha:
        raise RuntimeError("generation_manifest_hash_drift")
    manifest = load_json(path)
    if manifest.get("schema") != "donggrol.qwen_generation_batch.v1":
        raise RuntimeError("generation_manifest_schema")
    if manifest["failed_closed"] or manifest["not_started"] or manifest.get("authority_error"):
        raise RuntimeError("generation_not_complete_manual_review_required")
    verify_authorities(manifest["authority_snapshot"])
    if manifest["clone_mode"] != CLONE_MODE:
        raise RuntimeError("generation_clone_mode_drift")
    jobs = select_jobs(auth, manifest["selector"], manifest["seed_offset"])
    by_id = {j["job_id"]: j for j in jobs}
    seen = set()
    for row in manifest["attempts"]:
        job = row["job"]
        if job["job_id"] in seen or job["job_id"] not in by_id or row["error"]:
            raise RuntimeError("generation_job_set_invalid")
        seen.add(job["job_id"])
        expected = by_id[job["job_id"]]
        for key in ("ordinal", "pointer", "chapter_id", "speaker_id", "text_sha256", "spoken_text", "seed",
                    "reference_slice", "reference_slice_sha256", "ref_text", "output", "result"):
            if job[key] != expected[key]:
                raise RuntimeError(f"generation_identity_drift:{key}")
        attempt = Path(row["attempt_wav"]).resolve()
        if not attempt.is_relative_to(auth["candidate_root"].resolve()) or attempt.name != job["job_id"] + ".wav":
            raise RuntimeError("generation_audio_boundary")
        attempt_root = Path(job["output"]).parent.resolve() / "attempts"
        if Path(row["attempt_dir"]).resolve() != attempt.parent or attempt.parent.parent != attempt_root:
            raise RuntimeError("generation_attempt_directory_boundary")
        if not attempt.parent.name.endswith("-" + job["job_id"]):
            raise RuntimeError("generation_attempt_identity")
        checkpoint = attempt.parent / "generation.json"
        saved = load_json(checkpoint)
        if (saved.get("schema") != "donggrol.qwen_generation_checkpoint.v1" or saved.get("error") is not None
                or saved.get("asr_complete") is not False or saved.get("model") != manifest["model"]
                or saved.get("authority_snapshot") != manifest["authority_snapshot"]
                or saved.get("attempt_dir") != row["attempt_dir"]
                or saved.get("job") != job or saved.get("metrics") != row["metrics"]
                or saved.get("attempt_wav") != row["attempt_wav"]):
            raise RuntimeError("generation_checkpoint_drift")
        if wav_metrics(attempt, sf) != row["metrics"]:
            raise RuntimeError("generation_audio_hash_or_metrics_drift")
    for reused in manifest["reused"]:
        matching = [j for j in jobs if j["ordinal"] == reused["ordinal"]]
        if len(matching) != 1 or matching[0]["job_id"] in seen:
            raise RuntimeError("reused_job_set_invalid")
        seen.add(matching[0]["job_id"])
        completed_candidate(matching[0], sf)
        if sha256_file(Path(reused["result"])) != reused["result_sha256"]:
            raise RuntimeError("reused_result_hash_drift")
    if seen != set(by_id) or len(jobs) != manifest["jobs"]:
        raise RuntimeError("generation_job_coverage")
    return manifest


def mode_qa(auth, manifest_path, expected_sha, approval, batch_out, asr_device, cpu_threads, resume_complete):
    import soundfile as sf
    if batch_out and (batch_out.exists() or batch_out.with_name(batch_out.name + ".part").exists()):
        raise RuntimeError("batch_output_collision")
    manifest = validate_generation_manifest(auth, manifest_path, expected_sha, sf)
    pending, results = [], list(manifest["reused"])
    for row in manifest["attempts"]:
        job = row["job"]
        # A checkpoint proves generation complete. Existing final pairs may only be skipped explicitly.
        if Path(job["output"]).exists() or Path(job["result"]).exists():
            existing = completed_candidate(job, sf)
            if not resume_complete:
                raise RuntimeError("output_collision_fail_closed")
            results.append({"ordinal": job["ordinal"], "status": existing["status"], "reused_verified": True,
                            "output": job["output"], "sha256": existing["audio"]["sha256"]})
        else:
            if Path(job["output"] + ".part").exists() or Path(job["result"] + ".part").exists():
                raise RuntimeError("output_partial_exists")
            if (Path(row["attempt_dir"]) / "qa-failure.json").exists():
                raise RuntimeError("previous_qa_failure_manual_review_no_retry")
            pending.append(row)
    if asr_device == "cuda" and pending:
        gpu_preflight()
    os.environ["OMP_NUM_THREADS"] = str(cpu_threads)
    os.environ["MKL_NUM_THREADS"] = str(cpu_threads)
    offline_env()
    import torch
    torch.set_num_threads(cpu_threads)
    report = {"schema": "donggrol.qwen_clone_batch.v1", "approval_id": approval, "engine_id": ENGINE_ID,
              "clone_mode": CLONE_MODE, "jobs": manifest["jobs"], "results": results, "failed_closed": 0,
              "generation_manifest": str(manifest_path), "generation_manifest_sha256": expected_sha,
              "resource_policy": {"asr_device": asr_device, "cpu_threads": cpu_threads, "qwen_model_loads": 0},
              "started_at": now_iso(), "runtime_promotion_authorized": False}
    asr = None
    try:
        if pending:
            print(f"[QA] Whisper-small only; jobs={len(pending)} device={asr_device}", flush=True)
            asr = asr_pipeline(asr_device)
        for row in pending:
            job = row["job"]
            try:
                verify_authorities(manifest["authority_snapshot"])
                transcript = transcribe(asr, Path(row["attempt_wav"]), sf)
                scores = transcript_scores(job["spoken_text"], transcript)
                output = Path(job["output"])
                partial = output.with_name(output.name + ".part")
                if output.exists():
                    raise RuntimeError("output_collision_during_qa")
                with Path(row["attempt_wav"]).open("rb") as src, partial.open("xb") as dst:
                    shutil.copyfileobj(src, dst, length=4 * 1024 * 1024)
                if sha256_file(partial) != row["metrics"]["sha256"]:
                    raise RuntimeError("output_copy_hash_drift")
                os.rename(partial, output)
                metrics = wav_metrics(output, sf)
                status = ("candidate_generated_mechanical_gate_failed" if not metrics["passed"] else
                          "candidate_generated_pending_human_listening" if scores["normalized_exact_match"] else
                          "candidate_generated_transcript_gate_failed")
                result = {"schema": "donggrol.qwen_clone_result.v1", "status": status, "approval_id": approval,
                          "engine_id": ENGINE_ID, "model": manifest["model"], "language": manifest.get("language"),
                          **{k: job[k] for k in ("job_id", "seed_offset", "clone_mode", "ordinal", "pointer", "chapter_id",
                             "speaker_id", "speaker_label", "text", "text_sha256", "spoken_text", "spoken_override", "seed",
                             "reference_slice", "reference_slice_sha256", "ref_text")},
                          "audio": metrics, "asr": {"model": str(ASR_HOME), "device": asr_device, "transcript": transcript, **scores},
                          "resource_policy": report["resource_policy"], "generation_resource_policy": manifest["resource_policy"],
                          "peak_allocated_mib": row["peak_allocated_mib"], "peak_reserved_mib": row["peak_reserved_mib"],
                          "human_listening_approved": False, "runtime_promotion_authorized": False,
                          "attempt_dir": row["attempt_dir"], "started_at": row["started"], "completed_at": now_iso()}
                write_json_exclusive(Path(job["result"]), result)
                write_json_exclusive(Path(row["attempt_dir"]) / "result.json", result)
                results.append({"ordinal": job["ordinal"], "status": status, "output": str(output),
                                "sha256": metrics["sha256"], "transcript": transcript, **scores})
            except Exception as exc:
                error = f"{type(exc).__name__}:{exc}"
                report["failed_closed"] += 1
                results.append({"ordinal": job["ordinal"], "status": "failed_closed", "error": error})
                write_json_exclusive(Path(row["attempt_dir"]) / "qa-failure.json", {"error": error, "job": job, "at": now_iso()})
                break
    except Exception as exc:
        report["failed_closed"] += 1
        report["batch_error"] = f"{type(exc).__name__}:{exc}"
    finally:
        del asr
        gc.collect()
        report["not_started"] = manifest["jobs"] - len(results)
        report["pending_listening"] = sum(r["status"] == "candidate_generated_pending_human_listening" for r in results)
        report["transcript_failed"] = sum(r["status"] == "candidate_generated_transcript_gate_failed" for r in results)
        report["mechanical_failed"] = sum(r["status"] == "candidate_generated_mechanical_gate_failed" for r in results)
        report["completed_at"] = now_iso()
        try:
            verify_authorities(manifest["authority_snapshot"])
        except Exception as exc:
            report["failed_closed"] += 1
            report["authority_error"] = str(exc)
        if batch_out:
            write_json_exclusive(batch_out, report)
    return report


def mode_apply(auth, selector, approval, batch_out, seed_offset=0, asr_device="cpu", cpu_threads=2,
               resume_complete=False, phase="both", generation_manifest=None, generation_sha256=None):
    if not 1 <= cpu_threads <= 4:
        raise ValueError("cpu_threads_out_of_range")
    if generation_manifest is None:
        if phase == "qa" or batch_out is None:
            raise RuntimeError("apply_requires_generation_manifest_or_batch_out")
        generation_manifest = batch_out.with_name(batch_out.stem + ".generation.json")
    if batch_out:
        if batch_out.resolve() == generation_manifest.resolve():
            raise RuntimeError("generation_and_qa_outputs_must_differ")
        if batch_out.exists() or batch_out.with_name(batch_out.name + ".part").exists():
            raise RuntimeError("batch_output_collision")
    if phase == "qa":
        if not re.fullmatch(r"[a-f0-9]{64}", generation_sha256 or ""):
            raise RuntimeError("qa_requires_generation_sha256")
        return mode_qa(auth, generation_manifest, generation_sha256, approval, batch_out,
                       asr_device, cpu_threads, resume_complete)
    report = mode_generate(auth, selector, seed_offset, approval, generation_manifest, cpu_threads, resume_complete)
    if phase == "generate" or report["failed_closed"] or report["not_started"]:
        return report
    return mode_qa(auth, generation_manifest, sha256_file(generation_manifest), approval, batch_out,
                   asr_device, cpu_threads, resume_complete)


def main() -> int:
    parser = argparse.ArgumentParser()
    parser.add_argument("--probe", action="store_true")
    parser.add_argument("--prepare-references", action="store_true")
    parser.add_argument("--confirm-prepare-references", action="store_true")
    parser.add_argument("--plan", action="store_true")
    parser.add_argument("--apply", action="store_true")
    parser.add_argument("--confirm-qwen-generate", action="store_true")
    parser.add_argument("--jobs", default="canary")
    parser.add_argument("--approval", default="")
    parser.add_argument("--batch-out", default="")
    parser.add_argument("--seed-offset", type=int, default=0)
    parser.add_argument("--clone-mode", choices=("icl", "xvec"), default="icl")
    parser.add_argument("--asr-device", choices=("cpu", "cuda"), default="cpu")
    parser.add_argument("--cpu-threads", type=int, choices=range(1, 5), default=2)
    parser.add_argument("--resume-complete", action="store_true")
    parser.add_argument("--phase", choices=("both", "generate", "qa"), default="both")
    parser.add_argument("--generation-manifest", default="")
    parser.add_argument("--generation-sha256", default="")
    args = parser.parse_args()
    global CLONE_MODE
    CLONE_MODE = args.clone_mode
    modes = sum(bool(x) for x in (args.probe, args.prepare_references, args.plan, args.apply))
    if modes != 1:
        raise SystemExit("exactly one mode: --probe | --prepare-references | --plan | --apply")
    auth = load_authorities()
    if args.probe:
        with generator_lease():
            report = mode_probe(auth)
    elif args.prepare_references:
        report = mode_prepare_references(auth, args.confirm_prepare_references)
    elif args.plan:
        report = mode_plan(auth, args.jobs, args.seed_offset)
    else:
        if not args.confirm_qwen_generate or not re.fullmatch(r"APR-[A-Z0-9-]+", args.approval or ""):
            raise SystemExit("apply requires --confirm-qwen-generate and --approval APR-...")
        with generator_lease():
            report = mode_apply(auth, args.jobs, args.approval, Path(args.batch_out) if args.batch_out else None,
                                args.seed_offset, args.asr_device, args.cpu_threads, args.resume_complete, args.phase,
                                Path(args.generation_manifest) if args.generation_manifest else None, args.generation_sha256)
    print(json.dumps(report, ensure_ascii=False, indent=2), flush=True)
    return 1 if report.get("failed_closed", 0) or report.get("not_started", 0) else 0


if __name__ == "__main__":
    try:
        sys.exit(main())
    except Exception as exc:  # noqa: BLE001
        print(json.dumps({"status": "failed_closed", "error": f"{type(exc).__name__}:{exc}"}, ensure_ascii=False), flush=True)
        traceback.print_exc()
        sys.exit(1)
