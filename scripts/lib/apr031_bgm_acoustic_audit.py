import argparse
import json
import math

import numpy as np
import pyloudnorm as pyln
import soundfile as sf


def longest_true_run(values: np.ndarray) -> int:
    if values.size == 0:
        return 0
    padded = np.concatenate(([False], values, [False])).astype(np.int8)
    transitions = np.diff(padded)
    starts = np.flatnonzero(transitions == 1)
    ends = np.flatnonzero(transitions == -1)
    return int(np.max(ends - starts)) if starts.size else 0


def finite(value: float, label: str) -> float:
    if not math.isfinite(float(value)):
        raise ValueError(f"{label} is not finite")
    return float(value)


def analyze(filename: str) -> dict:
    audio, sample_rate = sf.read(filename, dtype="float64", always_2d=True)
    if audio.shape[0] == 0:
        raise ValueError("decoded audio is empty")
    meter = pyln.Meter(sample_rate)
    integrated_lufs = finite(meter.integrated_loudness(audio), "integrated_lufs")
    absolute_peak = float(np.max(np.abs(audio)))
    peak_dbfs = -120.0 if absolute_peak <= 0 else finite(20.0 * math.log10(absolute_peak), "peak_dbfs")
    silence_threshold = 10.0 ** (-60.0 / 20.0)
    silent_frames = np.max(np.abs(audio), axis=1) <= silence_threshold
    maximum_silence_seconds = longest_true_run(silent_frames) / sample_rate
    edge_samples = max(1, int(sample_rate * 0.05))
    loop_seam_delta = float(np.max(np.abs(audio[0] - audio[-1])))
    start_rms = float(np.sqrt(np.mean(np.square(audio[:edge_samples]))))
    end_rms = float(np.sqrt(np.mean(np.square(audio[-edge_samples:]))))
    return {
        "sample_rate_hz": int(sample_rate),
        "channels": int(audio.shape[1]),
        "decoded_frames": int(audio.shape[0]),
        "duration_seconds": round(audio.shape[0] / sample_rate, 4),
        "integrated_lufs": round(integrated_lufs, 3),
        "peak_dbfs": round(peak_dbfs, 3),
        "maximum_silence_seconds": round(maximum_silence_seconds, 4),
        "silence_threshold_dbfs": -60,
        "loop_seam_sample_delta": round(loop_seam_delta, 6),
        "loop_start_rms": round(start_rms, 6),
        "loop_end_rms": round(end_rms, 6),
        "loop_three_cycle_human_pass": False,
    }


def main() -> None:
    parser = argparse.ArgumentParser()
    parser.add_argument("--file", required=True)
    args = parser.parse_args()
    print(json.dumps(analyze(args.file), ensure_ascii=False, separators=(",", ":")))


if __name__ == "__main__":
    main()
