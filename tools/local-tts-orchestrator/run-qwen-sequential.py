"""Run Qwen generation and CPU ASR in separate, strictly serial processes.

The parent plan/apply contract owns input snapshots and E backups. This runner never
retries or promotes audio. Existing corpus selection is by the reviewed identity inventory.
"""
from pathlib import Path
import argparse
import hashlib
import json
import subprocess
import sys

ROOT = Path(__file__).resolve().parents[2]
TOOL = ROOT / "tools/local-tts-orchestrator"


def main():
    parser = argparse.ArgumentParser()
    mode = parser.add_mutually_exclusive_group(required=True)
    mode.add_argument("--plan", action="store_true")
    mode.add_argument("--apply", action="store_true")
    parser.add_argument("--jobs", required=True)
    parser.add_argument("--seed-offset", type=int, default=0)
    parser.add_argument("--approval", default="")
    parser.add_argument("--confirm-qwen-generate", action="store_true")
    parser.add_argument("--generation-manifest", type=Path)
    parser.add_argument("--batch-out", type=Path)
    parser.add_argument("--cpu-threads", type=int, choices=range(1, 5), default=2)
    parser.add_argument("--resume-complete", action="store_true")
    args = parser.parse_args()
    config = json.loads((TOOL / "config.json").read_text(encoding="utf-8"))
    engine = next(e for e in config["engines"] if e["id"] == "qwen3-tts-0.6b-base")
    python = Path(engine["python"])
    if not python.is_file():
        raise RuntimeError("dedicated_qwen_python_missing")
    common = [str(python), "-B", "-X", "utf8", str(TOOL / "generate-qwen-clone.py"),
              "--jobs", args.jobs, "--seed-offset", str(args.seed_offset), "--clone-mode", "xvec",
              "--asr-device", "cpu", "--cpu-threads", str(args.cpu_threads)]
    if args.plan:
        return subprocess.run([*common, "--plan"], cwd=ROOT, check=False).returncode
    if not args.confirm_qwen_generate or not args.approval or not args.generation_manifest or not args.batch_out:
        raise RuntimeError("apply_requires_approval_confirmation_and_two_exact_output_paths")
    if not args.generation_manifest.is_absolute() or not args.batch_out.is_absolute():
        raise RuntimeError("absolute_output_paths_required")
    args.generation_manifest = args.generation_manifest.resolve()
    args.batch_out = args.batch_out.resolve()
    for path in (args.generation_manifest, args.batch_out):
        if path.exists() or path.with_name(path.name + ".part").exists():
            raise RuntimeError("output_collision:" + str(path))
    if args.generation_manifest.resolve() == args.batch_out.resolve():
        raise RuntimeError("generation_and_qa_outputs_must_differ")
    apply_args = ["--apply", "--confirm-qwen-generate", "--approval", args.approval,
                  "--generation-manifest", str(args.generation_manifest), "--batch-out", str(args.batch_out)]
    if args.resume_complete:
        apply_args.append("--resume-complete")
    generated = subprocess.run([*common, *apply_args, "--phase", "generate"], cwd=ROOT, check=False)
    if generated.returncode:
        return generated.returncode
    # The generation subprocess has exited here: its CUDA context is released before ASR starts.
    digest = hashlib.sha256(args.generation_manifest.read_bytes()).hexdigest()
    return subprocess.run([*common, *apply_args, "--phase", "qa", "--generation-sha256", digest],
                          cwd=ROOT, check=False).returncode


if __name__ == "__main__":
    try:
        sys.exit(main())
    except Exception as exc:
        print(json.dumps({"status": "failed_closed", "error": f"{type(exc).__name__}:{exc}"}), flush=True)
        sys.exit(1)
