from __future__ import annotations

import json
import re
import shutil
import subprocess
import tempfile
from dataclasses import dataclass
from pathlib import Path

from PIL import Image


ROOT = Path(__file__).resolve().parents[1]
SOURCE_DIR = ROOT / "source" / "new" / "icons"
FRONTEND_OUT = ROOT / "frontend" / "src" / "assets" / "theme" / "sakura" / "icons"
ADMIN_OUT = ROOT / "admin-web" / "src" / "assets" / "theme" / "sakura" / "icons"
MANIFEST_PATH = SOURCE_DIR / "sakura-icons.manifest.json"
FRONTEND_MAP_PATH = ROOT / "frontend" / "src" / "constants" / "sakura-icons.ts"
ADMIN_MAP_PATH = ROOT / "admin-web" / "src" / "sakura-icons.ts"

DECORATION_KEYS = {
    "washi-texture",
    "journal-tape",
    "stamp-sticker",
    "dashed-border",
    "sakura-petal",
    "sakura-branch",
    "sakura-cluster",
    "falling-petals",
    "sakura-corner",
    "dish-card-flower",
    "empty-bowl",
    "cart-wreath",
    "quantity-add-deco",
    "quantity-minus-deco",
    "rating-flower",
    "photo-frame",
    "page-divider-flower-line",
}

ADMIN_KEYS = {
    "dashboard",
    "category-management",
    "dish-management",
    "preview-menu",
    "archive-management",
    "settings",
    "help-feedback",
}

NAVIGATION_KEYS = {"menu", "orders", "discover", "profile"}

FOOD_KEYS = {
    "home-family",
    "hot-dish-soup-bowl",
    "drink-coffee",
    "gift",
    "star-recommendation",
}

STATE_KEYS = {
    "image-placeholder",
    "empty-box",
    "empty-bowl",
    "info",
    "security-check",
    "calendar-date",
    "time-clock",
}

SOURCE_TO_KEY = {
    "上一页": "previous-page",
    "上传图片": "upload-image",
    "下一页": "next-page",
    "主题-太阳": "theme-sun",
    "信息提示": "info",
    "关闭": "close",
    "分类管理": "category-management",
    "刷新-重试": "refresh-retry",
    "加按钮装饰": "quantity-add-deco",
    "减按钮装饰": "quantity-minus-deco",
    "勾选完成": "check-done",
    "印章贴纸": "stamp-sticker",
    "历史订单-文件": "history-file",
    "发现": "discover",
    "后厨": "kitchen",
    "和纸纹理": "washi-texture",
    "图片占位": "image-placeholder",
    "备注-笔记": "note",
    "安全验证": "security-check",
    "家庭-家": "home-family",
    "密码锁": "password-lock",
    "密钥-改密": "key-change-password",
    "工作台": "dashboard",
    "帮助反馈": "help-feedback",
    "归档管理": "archive-management",
    "我的": "profile",
    "手帐胶带": "journal-tape",
    "手机预览": "phone-preview",
    "拖拽排序": "drag-sort",
    "搜索": "search",
    "日历日期": "calendar-date",
    "时间-时钟": "time-clock",
    "星标推荐": "star-recommendation",
    "显示密码": "show-password",
    "樱花团簇": "sakura-cluster",
    "樱花枝条": "sakura-branch",
    "樱花花瓣": "sakura-petal",
    "樱花角标": "sakura-corner",
    "添加": "add",
    "清单-剪贴板": "clipboard-list",
    "热菜-汤碗": "hot-dish-soup-bowl",
    "照片相框": "photo-frame",
    "爱心-喜欢": "heart-like",
    "用户-家庭成员": "user-family",
    "礼物": "gift",
    "空状态小碗": "empty-bowl",
    "空状态盒子": "empty-box",
    "编辑": "edit",
    "菜单": "menu",
    "菜品卡片小花": "dish-card-flower",
    "菜品管理": "dish-management",
    "虚线边框": "dashed-border",
    "订单": "orders",
    "设置": "settings",
    "评分小花": "rating-flower",
    "购物车": "cart",
    "购物车花环": "cart-wreath",
    "返回": "back",
    "进入-右箭头": "enter-arrow-right",
    "退出登录": "logout",
    "隐藏密码": "hide-password",
    "页面分割花线": "page-divider-flower-line",
    "预览菜单": "preview-menu",
    "飘落花瓣": "falling-petals",
    "饮品-咖啡": "drink-coffee",
    "\u767e\u5b9d\u7bb1": "toolbox",
    "\u7528\u836f\u8ba1\u7b97\u5668": "medicine-calculator",
    "\u7ecf\u671f\u8bb0\u5f55\u5668": "period-tracker",
    "\u5176\u4ed6": "more-tools",

    # Journal and reminder icons generated through the chroma-board workflow.
    "journal-timeline": "journal-timeline",
    "date-wish-list": "date-wish-list",
    "weekly-journal": "weekly-journal",
    "memory-book-pdf": "memory-book-pdf",
    "wish-completed": "wish-completed",
    "memory-book-download": "memory-book-download",
    "wechat-reminder-bell": "wechat-reminder-bell",
    "medicine-restock-reminder": "medicine-restock-reminder",
    "web-login-scan": "web-login-scan",
    "email-bind": "email-bind",
    "web-login-confirm": "web-login-confirm",
    "email-verification": "email-verification",

    # \u2500\u2500 health-cycle \u4e13\u7528\u56fe\u6807 \u2500\u2500
    "\u6d41\u91cf\u523b\u5ea6\u6c34\u6ef4": "flow-level-droplet",
    "\u7ecf\u8840\u989c\u8272\u8272\u5361": "flow-color-swatch",
    "\u75db\u7ecf\u70ed\u6c34\u888b": "pain-hot-bag",
    "\u5907\u6ce8\u624b\u5e10\u672c": "note-journal",
    "\u5fc3\u60c5\u6a31\u82b1\u8138": "mood-sakura-face",
    "\u75c7\u72b6\u8eab\u4f53\u8f6e\u5ed3": "symptom-body",
    "\u590d\u53e4\u4f53\u91cd\u79e4": "weight-scale",
    "\u57fa\u7840\u4f53\u6e29\u8ba1": "bbt-thermometer",
    "\u5206\u6ccc\u7269\u6c34\u6ef4": "discharge-droplet",
    "\u540c\u623f\u53cc\u7231\u5fc3": "sexual-activity-hearts",
    "\u8bb0\u5f55\u72b6\u6001\u526a\u8d34\u677f": "record-status-clipboard",
    "\u66f4\u591a\u8bb0\u5f55\u6536\u7eb3\u76d2": "more-record-box",
    "\u6708\u7ecf\u671f\u7ea2\u8272\u6c34\u6ef4": "phase-period-droplet",
    "\u9884\u6d4b\u7ecf\u671f\u865a\u7ebf\u6c34\u6ef4": "phase-predicted-droplet",
    "\u6392\u5375\u671f\u82b1\u82de": "phase-fertile-bud",
    "\u6392\u5375\u65e5\u73cd\u73e0\u661f\u5149": "phase-ovulation-star",
    "\u4eca\u5929\u6a31\u82b1\u4e66\u7b7e": "today-sakura-bookmark",
    "\u5df2\u8bb0\u5f55\u52fe\u9009\u5370\u7ae0": "logged-check-stamp",
    "\u672a\u8bb0\u5f55\u7a7a\u767d\u4fbf\u7b7e": "unlogged-blank-note",
    "\u5468\u671f\u5b8c\u6210\u82b1\u73af": "cycle-complete-wreath",
    "\u5e73\u5747\u5468\u671f\u5faa\u73af\u65e5\u5386": "trend-cycle-calendar",
    "\u5e73\u5747\u7ecf\u671f\u6c34\u6ef4\u65e5\u5386": "trend-period-calendar",
    "\u8fd130\u5929\u624b\u5e10\u9875": "trend-recent-journal",
    "\u75db\u7ecf\u8d8b\u52bf\u70ed\u6c34\u888b": "trend-pain-hot-bag",
    "\u65f6\u533a\u5730\u7403\u65f6\u949f": "settings-timezone-clock",
    "\u667a\u80fd\u9884\u6d4b\u661f\u5149\u65e5\u5386": "settings-smart-prediction",
    "\u7ecf\u671f\u63d0\u9192\u6c34\u6ef4\u94c3\u94db": "settings-period-bell",
    "\u6bcf\u65e5\u8bb0\u5f55\u7b14\u8bb0\u94c3\u94db": "settings-daily-bell",
}

MINI_ICON_ALIASES = {
    "arrow-left": "back",
    "arrow-right": "enter-arrow-right",
    "cart": "cart",
    "check": "check-done",
    "clock": "time-clock",
    "close": "close",
    "compass": "discover",
    "edit": "edit",
    "file": "history-file",
    "heart": "heart-like",
    "info": "info",
    "kitchen": "kitchen",
    "logout": "logout",
    "menu": "menu",
    "note": "note",
    "plus": "add",
    "profile": "profile",
    "search": "search",
    "sun": "theme-sun",
    "toolbox": "toolbox",
    "medicine-calculator": "medicine-calculator",
    "period-tracker": "period-tracker",
    "more-tools": "more-tools",
}

ADMIN_ICON_ALIASES = {
    "archive": "archive-management",
    "calendar-days": "calendar-date",
    "chevron-left": "previous-page",
    "chevron-right": "next-page",
    "circle-help": "help-feedback",
    "clipboard-list": "clipboard-list",
    "coffee": "drink-coffee",
    "compass": "discover",
    "eye": "show-password",
    "eye-off": "hide-password",
    "gift": "gift",
    "grip-vertical": "drag-sort",
    "home": "home-family",
    "image": "image-placeholder",
    "key-round": "key-change-password",
    "layout-dashboard": "dashboard",
    "list-tree": "category-management",
    "lock-keyhole": "password-lock",
    "package-open": "empty-box",
    "pencil": "edit",
    "plus": "add",
    "refresh-ccw": "refresh-retry",
    "search": "search",
    "settings": "settings",
    "shield-check": "security-check",
    "shopping-cart": "cart",
    "smartphone": "phone-preview",
    "soup": "hot-dish-soup-bowl",
    "star": "star-recommendation",
    "upload": "upload-image",
    "user": "user-family",
    "x": "close",
}


@dataclass(frozen=True)
class Asset:
    source_name: str
    key: str
    category: str
    max_size: int

    @property
    def output_name(self) -> str:
        return f"{self.key}.png"


def get_category(key: str) -> str:
    if key in DECORATION_KEYS:
        return "decoration"
    if key in ADMIN_KEYS:
        return "admin"
    if key in NAVIGATION_KEYS:
        return "navigation"
    if key in FOOD_KEYS:
        return "food"
    if key in STATE_KEYS:
        return "state"
    return "action"


def get_max_size(category: str) -> int:
    # Decoration used to be 384, but dual-theme main package delivery needs a
    # tighter budget once warm-cream is also shipped in the main package.
    return 256 if category == "decoration" else 128


PNGQUANT_QUALITY = "60-80"


def maybe_pngquant(png_path: Path) -> bool:
    if not shutil.which("pngquant"):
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
            return False
        if not out_path.exists() or out_path.stat().st_size <= 0:
            return False
        if out_path.stat().st_size >= png_path.stat().st_size:
            return False
        shutil.copyfile(out_path, png_path)
        return True


def make_asset(path: Path) -> Asset:
    source_stem = path.stem
    if source_stem not in SOURCE_TO_KEY:
        raise KeyError(f"No semantic key configured for {path.name}")

    key = SOURCE_TO_KEY[source_stem]
    category = get_category(key)
    return Asset(
        source_name=path.name,
        key=key,
        category=category,
        max_size=get_max_size(category),
    )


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
            "originalWidth": original_size[0],
            "originalHeight": original_size[1],
            "width": written_size[0],
            "height": written_size[1],
            "bytes": output_path.stat().st_size,
            "quantized": quantized,
        }


def write_ts_mapping(
    path: Path,
    export_name: str,
    aliases_name: str,
    aliases: dict[str, str],
    asset_prefix: str,
) -> None:
    keys = sorted(SOURCE_TO_KEY.values())
    lines = [
        "// Generated by scripts/generate-sakura-assets.py",
        "// Do not edit manually.",
        "",
    ]

    import_names: dict[str, str] = {}
    for key in keys:
        var_name = "icon" + "".join(part.capitalize() for part in key.split("-"))
        import_names[key] = var_name
        lines.append(f"import {var_name} from '{asset_prefix}/{key}.png'")

    lines.extend([
        "",
        "export type SakuraIconKey =",
    ])
    for index, key in enumerate(keys):
        prefix = "  | " if index else "  "
        lines.append(f"{prefix}'{key}'")

    lines.extend([
        "",
        f"export const {export_name}: Record<SakuraIconKey, string> = {{",
    ])
    for key in keys:
        lines.append(f"  '{key}': {import_names[key]},")
    lines.append("}")

    lines.extend([
        "",
        f"export const {aliases_name} = {{",
    ])
    for alias, key in sorted(aliases.items()):
        lines.append(f"  '{alias}': '{key}',")
    lines.append(f"}} as const satisfies Record<string, SakuraIconKey>")
    lines.append("")

    path.parent.mkdir(parents=True, exist_ok=True)
    path.write_text("\n".join(lines), encoding="utf-8")


def write_admin_ts_mapping() -> None:
    keys = sorted(SOURCE_TO_KEY.values())
    lines = [
        "// Generated by scripts/generate-sakura-assets.py",
        "// Do not edit manually.",
        "",
    ]

    import_names: dict[str, str] = {}
    for key in keys:
        var_name = "icon" + "".join(part.capitalize() for part in key.split("-"))
        import_names[key] = var_name
        lines.append(f"import {var_name} from './assets/theme/sakura/icons/{key}.png'")

    lines.extend([
        "",
        "export type SakuraIconKey =",
    ])
    for index, key in enumerate(keys):
        prefix = "  | " if index else "  "
        lines.append(f"{prefix}'{key}'")

    lines.extend([
        "",
        "export const SAKURA_ICONS: Record<SakuraIconKey, string> = {",
    ])
    for key in keys:
        lines.append(f"  '{key}': {import_names[key]},")
    lines.append("}")

    lines.extend([
        "",
        "export const SAKURA_ADMIN_ICON_ALIASES = {",
    ])
    for alias, key in sorted(ADMIN_ICON_ALIASES.items()):
        lines.append(f"  '{alias}': '{key}',")
    lines.append("} as const satisfies Record<string, SakuraIconKey>")
    lines.append("")

    ADMIN_MAP_PATH.parent.mkdir(parents=True, exist_ok=True)
    ADMIN_MAP_PATH.write_text("\n".join(lines), encoding="utf-8")


def main() -> None:
    source_paths = sorted(SOURCE_DIR.glob("*.png"), key=lambda item: item.name)
    assets = [make_asset(path) for path in source_paths]
    seen_keys: set[str] = set()
    manifest: list[dict[str, object]] = []

    for source_path, asset in zip(source_paths, assets):
        if asset.key in seen_keys:
            raise ValueError(f"Duplicate Sakura icon key: {asset.key}")
        seen_keys.add(asset.key)

        frontend_meta = resize_image(source_path, FRONTEND_OUT / asset.output_name, asset.max_size)
        admin_meta = resize_image(source_path, ADMIN_OUT / asset.output_name, asset.max_size)
        if frontend_meta["width"] != admin_meta["width"] or frontend_meta["height"] != admin_meta["height"]:
            raise ValueError(f"Mismatched generated size for {asset.key}")

        manifest.append({
            "key": asset.key,
            "source": asset.source_name,
            "category": asset.category,
            "output": asset.output_name,
            "originalWidth": frontend_meta["originalWidth"],
            "originalHeight": frontend_meta["originalHeight"],
            "width": frontend_meta["width"],
            "height": frontend_meta["height"],
            "maxSize": asset.max_size,
        })

    expected_keys = set(SOURCE_TO_KEY.values())
    if seen_keys != expected_keys:
        missing = sorted(expected_keys - seen_keys)
        extra = sorted(seen_keys - expected_keys)
        raise ValueError(f"Asset key mismatch. Missing={missing}; extra={extra}")

    MANIFEST_PATH.write_text(json.dumps(manifest, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")
    write_ts_mapping(
        FRONTEND_MAP_PATH,
        "SAKURA_ICONS",
        "SAKURA_MINI_ICON_ALIASES",
        MINI_ICON_ALIASES,
        "../assets/theme/sakura/icons",
    )
    write_admin_ts_mapping()
    validate_theme_icon_coverage(seen_keys)

    print(f"Generated {len(manifest)} Sakura assets")
    print(f"Manifest: {MANIFEST_PATH.relative_to(ROOT)}")
    print(f"Frontend assets: {FRONTEND_OUT.relative_to(ROOT)}")
    print(f"Admin assets: {ADMIN_OUT.relative_to(ROOT)}")


def validate_theme_icon_coverage(generated_keys: set[str]) -> None:
    """Ensure every physical file referenced by themes/sakura/icons.ts exists in generated assets.

    Business IconName coverage is enforced by TypeScript via Record<IconName, string>.
    This hook only validates that the sakura pack's physical PNG targets were generated.
    """
    theme_icons_path = ROOT / "frontend" / "src" / "themes" / "sakura" / "icons.ts"
    if not theme_icons_path.exists():
        print("Skip theme icon coverage: themes/sakura/icons.ts not found")
        return

    text = theme_icons_path.read_text(encoding="utf-8")
    referenced = set()
    for match in re.finditer(r"buildIconPath\('([^']+\.png)'\)", text):
        referenced.add(Path(match.group(1)).stem)

    missing = sorted(referenced - generated_keys)
    if missing:
        raise ValueError(
            "Theme pack references PNG keys missing from generated sakura assets: "
            + ", ".join(missing)
        )
    print(f"Theme icon coverage OK: {len(referenced)} physical keys referenced by sakura pack")


if __name__ == "__main__":
    main()
