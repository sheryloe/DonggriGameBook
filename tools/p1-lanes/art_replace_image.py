"""Drop-in replacement of one already-bound P1 image: same path, same format, same pixel size (art lane 1, r151+).

    python art_replace_image.py --src new.png --target public/generated/images/x.webp [--quality 88] [--gamma 0.85]
                                [--bias 0.5] [--backup-root E:/.../art-lane-1] [--receipt receipt.json] [--prompt-sha <sha256>]

The original is COPIED to the backup root before the write (never deleted). The receipt records before/after sha256 and
bytes, mean luminance before/after, and the generator provenance so the media-rights note can cite it. The immutable
media index row is fixed afterwards by tools/p1-lanes/art_index_rebind.mjs.
"""
import argparse
import hashlib
import json
import os
import shutil
import sys
from datetime import datetime

from PIL import Image, ImageStat

if hasattr(sys.stdout, "reconfigure"):
    sys.stdout.reconfigure(encoding="utf-8")


def sha(path):
    with open(path, "rb") as handle:
        return hashlib.sha256(handle.read()).hexdigest()


def luma(image):
    return round(ImageStat.Stat(image.convert("L")).mean[0], 2)


def fit(image, width, height, bias):
    sw, sh = image.size
    target = width / height
    if sw / sh > target:
        nw = int(round(sh * target))
        left = int(round((sw - nw) * bias))
        image = image.crop((left, 0, left + nw, sh))
    elif sw / sh < target:
        nh = int(round(sw / target))
        top = int(round((sh - nh) * bias))
        image = image.crop((0, top, sw, top + nh))
    return image.resize((width, height), Image.LANCZOS)


def main():
    p = argparse.ArgumentParser()
    p.add_argument("--src", required=True)
    p.add_argument("--target", required=True)
    p.add_argument("--quality", type=int, default=88)
    p.add_argument("--gamma", type=float, default=0.0, help="<1 lifts shadows; 0 = no grade")
    p.add_argument("--bias", type=float, default=0.5, help="crop bias when aspect ratios differ (0 = left/top, 1 = right/bottom)")
    p.add_argument("--backup-root", default="E:/DonggriPlatform_Asset/backups/DonggrolGameBook/2026-10-21/art-lane-1")
    p.add_argument("--receipt", required=True)
    p.add_argument("--prompt-sha", default="")
    p.add_argument("--dry-run", action="store_true")
    a = p.parse_args()

    with Image.open(a.target) as existing:
        size, fmt = existing.size, existing.format
        before_luma = luma(existing)
    before_sha, before_bytes = sha(a.target), os.path.getsize(a.target)
    with Image.open(a.src) as raw:
        source = raw.convert("RGB")
    src_luma = luma(source)
    if a.gamma:
        source = source.point([int(round(255 * ((i / 255) ** a.gamma))) for i in range(256)] * 3)
    out = fit(source, size[0], size[1], a.bias)
    graded_luma = luma(out)
    if a.dry_run:
        print(json.dumps({"size": size, "format": fmt, "luma_before": before_luma, "luma_src": src_luma, "luma_after": graded_luma}))
        return
    os.makedirs(a.backup_root, exist_ok=True)
    backup = os.path.join(a.backup_root, os.path.basename(a.target))
    if not os.path.exists(backup):  # re-runs keep the first original
        shutil.copy2(a.target, backup)
    if fmt == "WEBP":
        out.save(a.target, "WEBP", quality=a.quality, method=6)
    elif fmt == "PNG":
        out.save(a.target, "PNG", optimize=True)
    else:
        raise SystemExit(f"unsupported target format {fmt}")
    with Image.open(a.target) as written:
        assert written.size == size and written.format == fmt, (written.size, written.format)
    receipt = {
        "schema": "donggrol.p1.art_lane1_replace_receipt.v1",
        "applied_at": datetime.now().isoformat(timespec="seconds"),
        "target": a.target.replace("\\", "/"),
        "backup": backup.replace("\\", "/"),
        "source_image": a.src.replace("\\", "/"),
        "source_sha256": sha(a.src),
        "generator": "codex image_gen (image-gen-cli, provider codex)",
        "prompt_sha256": a.prompt_sha,
        "size": list(size),
        "format": fmt,
        "quality": a.quality,
        "gamma": a.gamma or None,
        "crop_bias": a.bias,
        "sha256_before": before_sha,
        "bytes_before": before_bytes,
        "sha256_after": sha(a.target),
        "bytes_after": os.path.getsize(a.target),
        "luma_before": before_luma,
        "luma_source": src_luma,
        "luma_after": luma(Image.open(a.target)),
    }
    receipts = []
    if os.path.exists(a.receipt):
        receipts = json.load(open(a.receipt, encoding="utf-8")).get("rows", [])
    receipts = [r for r in receipts if r["target"] != receipt["target"]] + [receipt]
    json.dump({"schema": receipt["schema"], "rows": receipts}, open(a.receipt, "w", encoding="utf-8"), ensure_ascii=False, indent=2)
    print(json.dumps(receipt, ensure_ascii=False))


if __name__ == "__main__":
    main()
