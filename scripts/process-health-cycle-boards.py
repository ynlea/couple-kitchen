"""Normalize health-cycle icon boards and extract transparent icon masters."""

from __future__ import annotations

import json
from dataclasses import dataclass
from pathlib import Path

from PIL import Image


ROOT = Path(__file__).resolve().parents[1]
BOARD_DIR = ROOT / "source" / "new" / "health-cycle-boards"
ICON_DIR = ROOT / "source" / "new" / "icons"
MANIFEST_PATH = ROOT / "source" / "new" / "health-cycle-icons.manifest.json"
BOARD_SIZE = 2048
ICON_SIZE = 512


@dataclass(frozen=True)
class Board:
    filename: str
    icons: tuple[str, str, str, str]


BOARDS = (
    Board("group-18-record-status.png", ("流量刻度水滴", "经血颜色色卡", "痛经热水袋", "备注手帐本")),
    Board("group-19-more-record-a.png", ("心情樱花脸", "症状身体轮廓", "复古体重秤", "基础体温计")),
    Board("group-20-more-record-b.png", ("分泌物水滴", "同房双爱心", "记录状态剪贴板", "更多记录收纳盒")),
    Board("group-21-cycle-phases.png", ("月经期红色水滴", "预测经期虚线水滴", "排卵期花苞", "排卵日珍珠星光")),
    Board("group-22-date-states.png", ("今天樱花书签", "已记录勾选印章", "未记录空白便签", "周期完成花环")),
    Board("group-23-trend-summary.png", ("平均周期循环日历", "平均经期水滴日历", "近30天手帐页", "痛经趋势热水袋")),
    Board("group-24-settings-reminders.png", ("时区地球时钟", "智能预测星光日历", "经期提醒水滴铃铛", "每日记录笔记铃铛")),
)


def is_chroma_green(red: int, green: int, blue: int) -> bool:
    """Return whether a pixel belongs to the generated bright-green background."""
    return green >= 150 and red <= 160 and blue <= 160 and green >= max(red, blue) * 1.5


def remove_chroma_key(image: Image.Image) -> Image.Image:
    """Turn the bright-green board background transparent and suppress green fringes."""
    rgba = image.convert("RGBA")
    pixels = list(rgba.get_flattened_data())
    cleaned: list[tuple[int, int, int, int]] = []
    for red, green, blue, alpha in pixels:
        if is_chroma_green(red, green, blue):
            cleaned.append((0, 0, 0, 0))
            continue
        if alpha and green >= 180 and green > max(red, blue) + 35:
            green = max(red, blue) + 15
        cleaned.append((red, green, blue, alpha))
    rgba.putdata(cleaned)
    return rgba


def trim_and_center(image: Image.Image) -> Image.Image:
    """Crop transparent padding, preserve a small safety margin, and center on 512px."""
    alpha = image.getchannel("A")
    bbox = alpha.getbbox()
    if bbox is None:
        raise ValueError("No non-transparent pixels were found in a board quadrant")

    left, top, right, bottom = bbox
    margin = 36
    left = max(0, left - margin)
    top = max(0, top - margin)
    right = min(image.width, right + margin)
    bottom = min(image.height, bottom + margin)
    trimmed = image.crop((left, top, right, bottom))
    trimmed.thumbnail((440, 440), Image.Resampling.LANCZOS)

    canvas = Image.new("RGBA", (ICON_SIZE, ICON_SIZE))
    offset = ((ICON_SIZE - trimmed.width) // 2, (ICON_SIZE - trimmed.height) // 2)
    canvas.alpha_composite(trimmed, offset)
    return canvas


def count_green_residue(image: Image.Image) -> int:
    """Count opaque or semi-opaque pixels that still match the chroma key."""
    return sum(
        alpha > 0 and is_chroma_green(red, green, blue)
        for red, green, blue, alpha in image.convert("RGBA").get_flattened_data()
    )


def qa_icon(path: Path) -> dict[str, int]:
    """Validate the alpha and chroma-key invariants required by the task."""
    with Image.open(path) as image:
        rgba = image.convert("RGBA")
        corners = ((0, 0), (rgba.width - 1, 0), (0, rgba.height - 1), (rgba.width - 1, rgba.height - 1))
        if any(rgba.getpixel(point)[3] != 0 for point in corners):
            raise ValueError(f"Transparent corner check failed: {path.name}")
        coverage = sum(alpha > 0 for _, _, _, alpha in rgba.get_flattened_data())
        if coverage == 0:
            raise ValueError(f"Empty icon: {path.name}")
        green_residue = count_green_residue(rgba)
        if green_residue:
            raise ValueError(f"Green residue in {path.name}: {green_residue}")
        return {"width": rgba.width, "height": rgba.height, "coverage": coverage, "green_residue": green_residue}


def main() -> None:
    manifest: list[dict[str, object]] = []
    for board in BOARDS:
        board_path = BOARD_DIR / board.filename
        if not board_path.exists():
            raise FileNotFoundError(board_path)

        with Image.open(board_path) as source:
            normalized = source.convert("RGBA").resize((BOARD_SIZE, BOARD_SIZE), Image.Resampling.LANCZOS)
        normalized.save(board_path, "PNG", optimize=True)

        quadrant_size = BOARD_SIZE // 2
        positions = ((0, 0), (quadrant_size, 0), (0, quadrant_size), (quadrant_size, quadrant_size))
        for icon_name, (left, top) in zip(board.icons, positions):
            quadrant = normalized.crop((left, top, left + quadrant_size, top + quadrant_size))
            icon = remove_chroma_key(trim_and_center(remove_chroma_key(quadrant)))
            icon_path = ICON_DIR / f"{icon_name}.png"
            icon.save(icon_path, "PNG", optimize=True)
            qa = qa_icon(icon_path)
            manifest.append({
                "board": board.filename,
                "sourceQuadrant": [left // quadrant_size, top // quadrant_size],
                "icon": icon_path.name,
                **qa,
            })

    MANIFEST_PATH.write_text(json.dumps(manifest, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")
    print(f"Normalized {len(BOARDS)} boards and extracted {len(manifest)} transparent icons")
    print(f"Manifest: {MANIFEST_PATH.relative_to(ROOT)}")


if __name__ == "__main__":
    main()
