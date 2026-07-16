#!/usr/bin/env python3
"""Derive warm-cream mini-program runtime icons from 512 masters.

Masters stay in source/warm-cream/icons. Runtime copies under
frontend/src/assets/theme/warm-cream/icons are resized so dual-theme
main-package delivery stays under the WeChat 2MiB limit.

Sizing (longest edge):
  - health icons: 256
  - decoration icons: 256
  - all other UI icons: 128

pngquant is applied when available (quality 60-80, skip-if-larger).
"""

from __future__ import annotations

import json
import shutil
import subprocess
import tempfile
from pathlib import Path

from PIL import Image

ROOT = Path(__file__).resolve().parents[1]
SOURCE_DIR = ROOT / "source" / "warm-cream" / "icons"
RUNTIME_DIR = ROOT / "frontend" / "src" / "assets" / "theme" / "warm-cream" / "icons"

HEALTH_FILES = {
    "bbt-thermometer.png",
    "cycle-complete-wreath.png",
    "discharge-droplet.png",
    "flow-color-swatch.png",
    "flow-level-droplet.png",
    "logged-check-stamp.png",
    "mood-cream-face.png",
    "more-record-box.png",
    "note-journal.png",
    "pain-hot-bag.png",
    "phase-fertile-bud.png",
    "phase-ovulation-star.png",
    "phase-period-droplet.png",
    "phase-predicted-droplet.png",
    "record-status-clipboard.png",
    "settings-daily-bell.png",
    "settings-period-bell.png",
    "settings-smart-prediction.png",
    "settings-timezone-clock.png",
    "sexual-activity-hearts.png",
    "symptom-body.png",
    "today-cream-bookmark.png",
    "trend-cycle-calendar.png",
    "trend-pain-hot-bag.png",
    "trend-period-calendar.png",
    "trend-recent-journal.png",
    "unlogged-blank-note.png",
    "weight-scale.png",
}

DECORATION_FILES = {
    "cream-washi.png",
    "journal-tape.png",
    "cream-stamp.png",
    "cream-petal.png",
    "cream-branch.png",
    "cream-cluster.png",
    "falling-leaves.png",
    "cream-corner.png",
    "dish-card-leaf.png",
    "cart-citrus-wreath.png",
    "quantity-add-deco.png",
    "quantity-minus-deco.png",
    "quantity-decoration.png",
    "rating-heart.png",
    "photo-frame.png",
    "cream-divider.png",
}

UI_MAX = 128
DECORATION_MAX = 256
HEALTH_MAX = 256
PNGQUANT_QUALITY = "60-80"


def max_size_for(file_name: str) -> tuple[str, int]:
    if file_name in HEALTH_FILES:
        return "health", HEALTH_MAX
    if file_name in DECORATION_FILES:
        return "decoration", DECORATION_MAX
    return "ui", UI_MAX


def has_pngquant() -> bool:
    return shutil.which("pngquant") is not None


def maybe_pngquant(png_path: Path) -> bool:
    if not has_pngquant():
        return False

    with tempfile.TemporaryDirectory() as tmp:
        out_path = Path(tmp) / "quant.png"
        result = subprocess.run(
            [
                "pngquant",
                "--quality",
                PNGQUANT_QUALITY,
                "--skip-if-larger",
                "--force",
                "--output",
                str(out_path),
                str(png_path),
            ],
            capture_output=True,
            text=True,
            check=False,
        )
        if result.returncode not in (0, 98, 99):
            # 98/99: quality match / output larger — keep optimized PNG
            return False
        if not out_path.exists() or out_path.stat().st_size <= 0:
            return False
        if out_path.stat().st_size >= png_path.stat().st_size:
            return False
        shutil.copyfile(out_path, png_path)
        return True


def resize_image(source_path: Path, output_path: Path, max_size: int) -> dict[str, object]:
    with Image.open(source_path) as image:
        image = image.convert("RGBA")
        original_size = image.size
        image.thumbnail((max_size, max_size), Image.Resampling.LANCZOS)
        output_path.parent.mkdir(parents=True, exist_ok=True)
        image.save(output_path, "PNG", optimize=True)
        quantized = maybe_pngquant(output_path)
        with Image.open(output_path) as written:
            written_size = written.size
        return {
            "file": output_path.name,
            "originalWidth": original_size[0],
            "originalHeight": original_size[1],
            "width": written_size[0],
            "height": written_size[1],
            "bytes": output_path.stat().st_size,
            "quantized": quantized,
            "maxSize": max_size,
        }


def main() -> int:
    if not SOURCE_DIR.is_dir():
        raise SystemExit(f"Missing source masters: {SOURCE_DIR}")

    sources = sorted(SOURCE_DIR.glob("*.png"))
    if not sources:
        raise SystemExit(f"No PNG masters in {SOURCE_DIR}")

    results: list[dict[str, object]] = []
    by_category: dict[str, int] = {"ui": 0, "decoration": 0, "health": 0}
    total_bytes = 0

    for source_path in sources:
        category, max_size = max_size_for(source_path.name)
        output_path = RUNTIME_DIR / source_path.name
        meta = resize_image(source_path, output_path, max_size)
        meta["category"] = category
        results.append(meta)
        by_category[category] = by_category.get(category, 0) + 1
        total_bytes += int(meta["bytes"])

    # Drop runtime files that no longer have a master (should be none).
    source_names = {path.name for path in sources}
    for stale in RUNTIME_DIR.glob("*.png"):
        if stale.name not in source_names:
            stale.unlink()

    summary = {
        "sourceDir": str(SOURCE_DIR.relative_to(ROOT)),
        "runtimeDir": str(RUNTIME_DIR.relative_to(ROOT)),
        "count": len(results),
        "byCategory": by_category,
        "totalBytes": total_bytes,
        "totalKiB": round(total_bytes / 1024, 1),
        "pngquant": has_pngquant(),
        "pngquantQuality": PNGQUANT_QUALITY if has_pngquant() else None,
        "limits": {
            "ui": UI_MAX,
            "decoration": DECORATION_MAX,
            "health": HEALTH_MAX,
        },
        "files": results,
    }

    report_path = SOURCE_DIR.parent / "runtime-optimize-report.json"
    report_path.write_text(json.dumps(summary, indent=2) + "\n", encoding="utf-8")

    print(
        f"optimized {len(results)} warm-cream runtime icons → "
        f"{summary['totalKiB']} KiB "
        f"(ui={by_category['ui']}, deco={by_category['decoration']}, health={by_category['health']})"
    )
    print(f"report: {report_path.relative_to(ROOT)}")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
