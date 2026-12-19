#!/usr/bin/env python3
"""Extract pixel sprites from the Goblin Slaying source sheets.

Pure-black backgrounds become transparent. Goblin sheets use the source
alpha channel (the painted smoke is low-alpha). Crops are padded so outlines
and weapons are not clipped. A contact sheet is written for visual review.
"""

from __future__ import annotations

import json
import shutil
from pathlib import Path

import cv2
import numpy as np
from PIL import Image

ROOT = Path(__file__).resolve().parents[1]
SRC = ROOT / "art" / "source"
OUT = ROOT / "public" / "assets"
PREVIEW = ROOT / "art" / "preview"


def ensure_clean(path: Path) -> None:
    if path.exists():
        shutil.rmtree(path)
    path.mkdir(parents=True, exist_ok=True)


def save_rgba(arr: np.ndarray, path: Path) -> None:
    path.parent.mkdir(parents=True, exist_ok=True)
    Image.fromarray(cv2.cvtColor(arr, cv2.COLOR_BGRA2RGBA)).save(path)


def key_black(bgr: np.ndarray, thresh: int = 12) -> np.ndarray:
    bgra = cv2.cvtColor(bgr, cv2.COLOR_BGR2BGRA)
    dark = (bgr[:, :, 0] <= thresh) & (bgr[:, :, 1] <= thresh) & (bgr[:, :, 2] <= thresh)
    bgra[:, :, 3] = np.where(dark, 0, 255).astype(np.uint8)
    return bgra


def trim_alpha(img: np.ndarray, pad: int = 1) -> np.ndarray:
    a = img[:, :, 3]
    ys, xs = np.where(a > 8)
    if len(xs) == 0:
        return img
    y0, y1 = max(0, ys.min() - pad), min(img.shape[0], ys.max() + 1 + pad)
    x0, x1 = max(0, xs.min() - pad), min(img.shape[1], xs.max() + 1 + pad)
    return img[y0:y1, x0:x1]


def crop_pad(img: np.ndarray, x: int, y: int, w: int, h: int, pad: int = 2) -> np.ndarray:
    H, W = img.shape[:2]
    x0, y0 = max(0, x - pad), max(0, y - pad)
    x1, y1 = min(W, x + w + pad), min(H, y + h + pad)
    return img[y0:y1, x0:x1].copy()


def components(mask: np.ndarray):
    n, _labels, stats, _ = cv2.connectedComponentsWithStats(mask, connectivity=8)
    boxes = []
    for i in range(1, n):
        x, y, w, h, area = (int(v) for v in stats[i])
        boxes.append((x, y, w, h, area))
    return boxes


def row_frames(content: np.ndarray, y0: int, y1: int, x0: int, x1: int, min_w: int = 18):
    sub = content[y0:y1, x0:x1]
    col = sub.mean(axis=0)
    frames = []
    inf = False
    fs = 0
    for i, v in enumerate(col):
        if v > 0.08 and not inf:
            fs = i
            inf = True
        elif v <= 0.08 and inf:
            if i - fs >= min_w:
                frames.append((x0 + fs, x0 + i))
            inf = False
    if inf and len(col) - fs >= min_w:
        frames.append((x0 + fs, x0 + len(col)))
    # Drop slivers left by spell sparks, then merge fragments separated by a hairline.
    widths = [b - a for a, b in frames]
    if not widths:
        return []
    med = float(np.median(widths))
    cleaned = []
    for a, b in frames:
        w = b - a
        if w < max(16, med * 0.38) and cleaned and (a - cleaned[-1][1]) < 14:
            cleaned[-1] = (cleaned[-1][0], b)
        elif w >= 16:
            cleaned.append((a, b))
    return cleaned


def content_rows(content: np.ndarray, x0: int, x1: int, y0: int, y1: int, min_h: int = 24):
    sub = content[y0:y1, x0:x1]
    row = sub.mean(axis=1)
    bands = []
    inb = False
    s = 0
    for i, v in enumerate(row):
        if v > 0.02 and not inb:
            s = i
            inb = True
        elif v <= 0.02 and inb:
            if i - s >= min_h:
                bands.append((y0 + s, y0 + i))
            inb = False
    if inb and (len(row) - s) >= min_h:
        bands.append((y0 + s, y0 + len(row)))
    return bands


def extract_heroes(manifest: dict) -> None:
    bgr = cv2.imread(str(SRC / "heroes.png"))
    keyed = key_black(bgr, 10)
    gray = cv2.cvtColor(bgr, cv2.COLOR_BGR2GRAY)
    content = gray > 16
    # Portrait rectangles measured on this sheet. Dark armor splits connected
    # components, so the boxes are explicit. They include the full figure.
    portraits = {
        "warrior": (46, 69, 153, 214, 0),
        "rogue": (791, 72, 146, 169, 0),
        "mage": (15, 588, 191, 220, 0),
        "cleric": (790, 587, 200, 218, 0),
    }
    layout = {
        "warrior": (300, 770, 60, 515, ["idle", "walk", "run", "attack", "hurt", "dead"]),
        "rogue": (1040, 1530, 60, 515, ["idle", "walk", "run", "attack", "hurt", "dead"]),
        "mage": (300, 770, 560, 1015, ["idle", "walk", "run", "cast", "hurt", "dead"]),
        "cleric": (1040, 1530, 560, 1015, ["idle", "walk", "run", "cast", "heal", "hurt", "dead"]),
    }
    manifest["heroes"] = {}
    for name, (x0, x1, y0, y1, anims) in layout.items():
        folder = OUT / "heroes" / name
        px, py, pw, ph, _ = portraits[name]
        portrait = trim_alpha(crop_pad(keyed, px, py, pw, ph, 2))
        save_rgba(portrait, folder / "portrait.png")
        bands = content_rows(content, x0, x1, y0, y1)
        # Keep the tallest bands; labels are short.
        bands = [b for b in bands if (b[1] - b[0]) >= 28]
        entry = {"portrait": f"assets/heroes/{name}/portrait.png"}
        for anim in anims:
            entry[anim] = []
        for anim, band in zip(anims, bands):
            frames = row_frames(content, band[0], band[1], x0, x1)
            # Prone bodies split where a black gap falls between torso and legs.
            if anim == "dead":
                merged = []
                for a, b in frames:
                    if merged and a - merged[-1][1] < 4:
                        merged[-1] = (merged[-1][0], b)
                    else:
                        merged.append((a, b))
                frames = merged
            kept = []
            for a, b in frames:
                strip = content[band[0] : band[1], a:b]
                ys = np.where(strip.any(axis=1))[0]
                if len(ys) == 0:
                    continue
                h = int(ys.max() - ys.min()) + 1
                # Sheet labels ("Attack") are short. Corpses are short too, but wide.
                if anim != "dead" and h < 26:
                    continue
                kept.append((a, b, ys))
            for i, (a, b, ys) in enumerate(kept):
                yy0, yy1 = band[0] + int(ys.min()), band[0] + int(ys.max()) + 1
                crop = trim_alpha(keyed[yy0:yy1, a:b], 1)
                rel = f"assets/heroes/{name}/{anim}_{i}.png"
                save_rgba(crop, OUT / "heroes" / name / f"{anim}_{i}.png")
                entry[anim].append(rel)
        manifest["heroes"][name] = entry


def goblin_alpha(path: Path) -> np.ndarray:
    im = cv2.imread(str(path), cv2.IMREAD_UNCHANGED)
    if im.shape[2] == 3:
        im = cv2.cvtColor(im, cv2.COLOR_BGR2BGRA)
    # Smoke sits at low alpha. Keep the painted sprite, including soft outlines.
    a = im[:, :, 3].copy()
    im[:, :, 3] = np.where(a < 40, 0, a)
    return im


def extract_goblins(manifest: dict) -> None:
    im = goblin_alpha(SRC / "goblins.png")
    a = im[:, :, 3]
    mask = (a > 145).astype(np.uint8) * 255
    boxes = []
    for x, y, w, h, area in components(mask):
        if 70 < y < 810 and 120 < x < 1020 and 180 < area < 11000 and h > 30 and 18 < w < 120:
            boxes.append((x, y, w, h, area))
    boxes.sort(key=lambda b: b[1] + b[3] / 2)
    rows: list[list[tuple]] = []
    for b in boxes:
        cy = b[1] + b[3] / 2
        if not rows or cy - (rows[-1][-1][1] + rows[-1][-1][3] / 2) > 24:
            rows.append([b])
        else:
            rows[-1].append(b)
    rank_names = [
        "lesser",
        "trained",
        "hobgoblin",
        "veteran",
        "elite",
        "champion",
        "lord",
        "king",
    ]
    manifest["goblins"] = {}
    for ri, row in enumerate(rows[:8]):
        row = sorted(row, key=lambda b: b[0])
        heights = [b[3] for b in row]
        med = float(np.median(heights))
        dead_i = [i for i, b in enumerate(row) if b[3] < med * 0.82]
        if not dead_i:
            # Last frame is the defeated pose when the sheet has no short corpse.
            dead_i = [len(row) - 1]
        first_dead = min(dead_i)
        hurt_i = [first_dead - 1] if first_dead > 0 else []
        attack_i = list(range(min(5, first_dead), first_dead))
        if len(attack_i) < 2:
            attack_i = list(range(max(0, first_dead - 3), first_dead))
        idle_i = [i for i in range(0, min(attack_i[0] if attack_i else first_dead, 4))]
        if not idle_i:
            idle_i = [0]
        groups = {"idle": idle_i, "attack": attack_i, "hurt": hurt_i, "dead": dead_i}
        key = f"rank{ri + 1}"
        entry = {"name": rank_names[ri]}
        for anim, idxs in groups.items():
            entry[anim] = []
            for n, i in enumerate(idxs):
                x, y, w, h, _ = row[i]
                crop = trim_alpha(crop_pad(im, x, y, w, h, 2), 0)
                rel = f"assets/goblins/{key}/{anim}_{n}.png"
                save_rgba(crop, OUT / "goblins" / key / f"{anim}_{n}.png")
                entry[anim].append(rel)
        manifest["goblins"][key] = entry

    # Special classes live in the right-hand panel, four poses each.
    specials = []
    for x, y, w, h, area in components(mask):
        if x > 1150 and 100 < y < 800 and h > 48 and w > 36 and 800 < area < 9000:
            specials.append((x, y, w, h, area))
    specials.sort(key=lambda b: (b[1], b[0]))
    srows: list[list[tuple]] = []
    for b in specials:
        cy = b[1] + b[3] / 2
        if not srows or cy - (srows[-1][0][1] + srows[-1][0][3] / 2) > 40:
            srows.append([b])
        else:
            srows[-1].append(b)
    class_names = ["archer", "shaman", "rogue", "berserker", "spearman", "mage"]
    for name, row in zip(class_names, srows):
        row = sorted(row, key=lambda b: b[0])
        entry = {}
        # Four frames: idle, idle alt, attack, attack alt. Widest is the swing.
        widest = max(range(len(row)), key=lambda i: row[i][2] * row[i][3])
        idle_idx = [i for i in range(len(row)) if i != widest][:2] or [0]
        attack_idx = [widest] + [i for i in range(len(row)) if i != widest and i not in idle_idx]
        for anim, idxs in (("idle", idle_idx), ("attack", attack_idx or [widest])):
            entry[anim] = []
            for n, i in enumerate(idxs):
                x, y, w, h, _ = row[i]
                crop = trim_alpha(crop_pad(im, x, y, w, h, 2), 0)
                rel = f"assets/goblins/{name}/{anim}_{n}.png"
                save_rgba(crop, OUT / "goblins" / name / f"{anim}_{n}.png")
                entry[anim].append(rel)
        entry["hurt"] = entry["idle"][:1]
        entry["dead"] = []
        manifest["goblins"][name] = entry

    # Boss cards along the bottom. Inset past the frame and the caption.
    cards = {
        "armored": (20, 242, 888, 996),
        "brute": (266, 528, 888, 996),
        "warlord": (554, 794, 888, 996),
        "king": (820, 1120, 878, 996),
    }
    for name, (x0, x1, y0, y1) in cards.items():
        card = im[y0:y1, x0:x1].copy()
        # Knock out the light-gray card border and the white caption.
        rgb = card[:, :, :3]
        mx = rgb.max(axis=2)
        mn = rgb.min(axis=2)
        grayish = (mx.astype(int) - mn.astype(int) < 28) & (mx > 90)
        card[:, :, 3] = np.where(grayish, 0, card[:, :, 3])
        sub_a = card[:, :, 3]
        sub_mask = (sub_a > 140).astype(np.uint8) * 255
        parts = []
        for x, y, w, h, area in components(sub_mask):
            if area > 350 and h > 28 and w > 16:
                parts.append((x, y, w, h, area))
        parts.sort(key=lambda b: b[0])
        entry = {"idle": [], "attack": [], "hurt": [], "dead": []}
        # Prefer the largest sprite as the combat idle; a second pose, if present, attacks.
        parts_by_area = sorted(parts, key=lambda b: b[4], reverse=True)
        chosen = parts_by_area[:2]
        chosen.sort(key=lambda b: b[0])
        for n, (x, y, w, h, _) in enumerate(chosen):
            crop = trim_alpha(crop_pad(card, x, y, w, h, 1), 0)
            anim = "idle" if n == 0 else "attack"
            # Largest should be idle even if it is on the right (king, warlord).
            rel = f"assets/goblins/boss/{name}_{anim}.png"
            save_rgba(crop, OUT / "goblins" / "boss" / f"{name}_{anim}.png")
            entry[anim].append(rel)
        if entry["attack"] and not entry["idle"]:
            entry["idle"] = entry["attack"]
        if len(parts_by_area) == 1:
            entry["attack"] = entry["idle"][:]
        elif entry["idle"] and entry["attack"]:
            # If the right-hand sprite is larger, it is the hero pose — use it for both.
            if parts_by_area[0][0] > parts_by_area[-1][0]:
                big = f"assets/goblins/boss/{name}_attack.png"
                entry["idle"] = [big]
        entry["hurt"] = entry["idle"][:1]
        entry["dead"] = []
        manifest["goblins"][f"boss_{name}"] = entry


def extract_black_sheet_columns(manifest: dict) -> None:
    bgr = cv2.imread(str(SRC / "ores.png"))
    keyed = key_black(bgr, 14)
    gray = cv2.cvtColor(bgr, cv2.COLOR_BGR2GRAY)
    mask = (gray > 18).astype(np.uint8) * 255
    # Ore band is the top block, eight labeled columns.
    ore_names = [
        "copper",
        "iron",
        "silver",
        "gold",
        "mithril",
        "shadow_crystal",
        "dragonstone",
        "celestial",
    ]
    manifest["ores"] = {}
    # Column anchors are the caption centers on this sheet, not equal slices.
    label_centers = [103, 300, 475, 667, 854, 1057, 1248, 1436]
    ore_parts = []
    for x, y, w, h, area in components(mask):
        if 80 < y < 300 and area > 700 and h > 30 and w > 28:
            ore_parts.append((x, y, w, h, area))
    columns: list[list[tuple]] = [[] for _ in ore_names]
    for part in ore_parts:
        cx = part[0] + part[2] / 2
        idx = int(np.argmin([abs(cx - c) for c in label_centers]))
        columns[idx].append(part)
    for name, parts in zip(ore_names, columns):
        if not parts:
            raise SystemExit(f"missing ore column {name}")
        parts.sort(key=lambda b: (b[1], -b[4]))
        # Top cluster in the column is the large deposit sprite.
        top = [p for p in parts if p[1] < 160] or parts
        big = max(top, key=lambda b: b[4])
        crop = trim_alpha(crop_pad(keyed, *big[:4], pad=2))
        rel = f"assets/ores/{name}.png"
        save_rgba(crop, OUT / "ores" / f"{name}.png")
        manifest["ores"][name] = rel
        lower = [p for p in parts if p[1] >= 160 and p is not big]
        if lower:
            sm = max(lower, key=lambda b: b[4])
            sc = trim_alpha(crop_pad(keyed, *sm[:4], pad=1))
            save_rgba(sc, OUT / "ores" / f"{name}_vein.png")
            manifest["ores"][f"{name}_vein"] = f"assets/ores/{name}_vein.png"

    # Cave entrances sit lower. Take the largest sprite in each labeled cave column.
    cave_names = ["cave", "large_cave", "ruined_cave", "mossy_cave", "crystal_cave", "lava_cave"]
    # Find the cave band by looking for a dense row of content below the trees.
    row = (gray > 18).mean(axis=1)
    # Use a fixed band that matches this sheet: entrances begin around y=700.
    y0, y1 = 700, 1000
    manifest["props"] = {}
    # Seven groups across; the last is rocks. Split by vertical gaps.
    sub = (gray[y0:y1] > 18)
    col = sub.mean(axis=0)
    spans = []
    inf = False
    fs = 0
    for i, v in enumerate(col):
        if v > 0.02 and not inf:
            fs = i
            inf = True
        elif v <= 0.02 and inf:
            if i - fs > 40:
                spans.append((fs, i))
            inf = False
    if inf:
        spans.append((fs, gray.shape[1]))
    for name, (sx0, sx1) in zip(cave_names, spans):
        region = mask[y0:y1, sx0:sx1]
        parts = [b for b in components(region) if b[4] > 800 and b[3] > 40 and b[2] > 40]
        if not parts:
            continue
        big = max(parts, key=lambda b: b[4])
        crop = trim_alpha(crop_pad(keyed[y0:y1, sx0:sx1], *big[:4], pad=2))
        rel = f"assets/props/{name}.png"
        save_rgba(crop, OUT / "props" / f"{name}.png")
        manifest["props"][name] = rel


def extract_npcs(manifest: dict) -> None:
    bgr = cv2.imread(str(SRC / "tavern-npcs.png"))
    keyed = key_black(bgr, 12)
    gray = cv2.cvtColor(bgr, cv2.COLOR_BGR2GRAY)
    mask = (gray > 16).astype(np.uint8) * 255
    # NPC block is the upper-left. Character sprites are taller than furniture bits.
    boxes = []
    for x, y, w, h, area in components(mask):
        if x < 700 and 40 < y < 620 and 24 < w < 130 and 50 < h < 120 and 500 < area < 8000:
            boxes.append((x, y, w, h, area))
    boxes.sort(key=lambda b: (b[1], b[0]))
    rows: list[list[tuple]] = []
    for b in boxes:
        cy = b[1] + b[3] / 2
        if not rows or cy - (rows[-1][0][1] + rows[-1][0][3] / 2) > 28:
            rows.append([b])
        else:
            rows[-1].append(b)
    names = ["innkeeper_m", "innkeeper_f", "patron_m", "patron_f", "bard", "guard"]
    manifest["npcs"] = {}
    for name, row in zip(names, rows):
        row = sorted(row, key=lambda b: b[0])
        heights = [b[3] for b in row]
        med_h = float(np.median(heights)) if heights else 0
        full = [b for b in row if b[3] >= max(72, med_h * 0.9)]
        row = (full or row)[:4]
        frames = []
        for i, (x, y, w, h, _) in enumerate(row):
            crop = trim_alpha(crop_pad(keyed, x, y, w, h, 1))
            rel = f"assets/npcs/{name}_{i}.png"
            save_rgba(crop, OUT / "npcs" / f"{name}_{i}.png")
            frames.append(rel)
        manifest["npcs"][name] = frames


def extract_buildings(manifest: dict) -> None:
    bgr = cv2.imread(str(SRC / "buildings.png"))
    keyed = key_black(bgr, 12)
    gray = cv2.cvtColor(bgr, cv2.COLOR_BGR2GRAY)
    mask = (gray > 18).astype(np.uint8) * 255
    # First row of buildings: guild, tavern, blacksmith, market, shop.
    wanted = {
        "guild": 0,
        "tavern": 1,
        "blacksmith": 2,
        "mine": 2,  # placeholder, replaced below if a mine entrance is found
    }
    # Mine entrance is on the third row, first column. Slice by a coarse grid.
    H, W = gray.shape
    # Detect large sprites and pick by position.
    boxes = [b for b in components(mask) if b[4] > 8000 and b[2] > 80 and b[3] > 70 and b[1] > 40]
    boxes.sort(key=lambda b: (b[1] // 180, b[0]))
    # Row 0
    row0 = [b for b in boxes if b[1] < 280]
    row0.sort(key=lambda b: b[0])
    row2 = [b for b in boxes if 500 < b[1] < 780]
    row2.sort(key=lambda b: b[0])
    picks = {}
    labels = ["guild", "tavern", "blacksmith"]
    for name, b in zip(labels, row0[:3]):
        picks[name] = b
    if row2:
        picks["mine"] = row2[0]
    manifest["buildings"] = {}
    for name, (x, y, w, h, _) in picks.items():
        crop = trim_alpha(crop_pad(keyed, x, y, w, h, 2))
        rel = f"assets/buildings/{name}.png"
        save_rgba(crop, OUT / "buildings" / f"{name}.png")
        manifest["buildings"][name] = rel
    # silence unused
    _ = wanted


def trim_margin(src: Path, dest: Path, blank) -> None:
    im = Image.open(src).convert("RGB")
    w, h = im.size
    px = im.load()

    def mostly(points) -> bool:
        bad = sum(1 for p in points if not blank(p))
        return bad / max(1, len(points)) < 0.2

    def row_blank(y: int) -> bool:
        return mostly([px[x, y] for x in range(0, w, 2)])

    def col_blank(x: int) -> bool:
        return mostly([px[x, y] for y in range(0, h, 2)])

    top = 0
    while top < h - 2 and row_blank(top):
        top += 1
    bottom = h - 1
    while bottom > top and row_blank(bottom):
        bottom -= 1
    left = 0
    while left < w - 2 and col_blank(left):
        left += 1
    right = w - 1
    while right > left and col_blank(right):
        right -= 1
    cropped = im.crop((left, top, right + 1, bottom + 1))
    dest.parent.mkdir(parents=True, exist_ok=True)
    if dest.suffix.lower() in {".jpg", ".jpeg"}:
        cropped.save(dest, quality=92, subsampling=0)
    else:
        cropped.save(dest)


def copy_backgrounds() -> None:
    shutil.copy(SRC / "crystal-cave.jpg", OUT / "bg" / "title-cave.jpg")
    shutil.copy(SRC / "town.png", OUT / "bg" / "town.png")
    trim_margin(SRC / "tavern.png", OUT / "bg" / "tavern.png", lambda p: p[0] < 12 and p[1] < 12 and p[2] < 12)
    trim_margin(SRC / "blacksmith.jpg", OUT / "bg" / "blacksmith.jpg", lambda p: p[0] > 240 and p[1] > 240 and p[2] > 240)


def contact_sheet(paths: list[Path], dest: Path, cell: int = 96, cols: int = 10) -> None:
    if not paths:
        return
    rows = (len(paths) + cols - 1) // cols
    sheet = Image.new("RGBA", (cols * cell, rows * cell), (32, 28, 36, 255))
    for i, p in enumerate(paths):
        im = Image.open(p).convert("RGBA")
        scale = min((cell - 8) / im.width, (cell - 8) / im.height, 3)
        im = im.resize((max(1, int(im.width * scale)), max(1, int(im.height * scale))), Image.NEAREST)
        r, c = divmod(i, cols)
        ox = c * cell + (cell - im.width) // 2
        oy = r * cell + (cell - im.height) // 2
        sheet.alpha_composite(im, (ox, oy))
    dest.parent.mkdir(parents=True, exist_ok=True)
    sheet.save(dest)


def main() -> None:
    ensure_clean(OUT)
    PREVIEW.mkdir(parents=True, exist_ok=True)
    (OUT / "bg").mkdir(parents=True, exist_ok=True)
    manifest: dict = {"backgrounds": {
        "title": "assets/bg/title-cave.jpg",
        "town": "assets/bg/town.png",
        "tavern": "assets/bg/tavern.png",
        "blacksmith": "assets/bg/blacksmith.jpg",
    }}
    copy_backgrounds()
    extract_heroes(manifest)
    extract_goblins(manifest)
    extract_black_sheet_columns(manifest)
    extract_npcs(manifest)
    extract_buildings(manifest)
    text = json.dumps(manifest, indent=2)
    (OUT / "manifest.json").write_text(text)
    game_dir = ROOT / "src" / "game"
    game_dir.mkdir(parents=True, exist_ok=True)
    (game_dir / "spriteManifest.json").write_text(text)
    # Review sheets
    hero_files = sorted((OUT / "heroes").glob("*/*.png"))
    gob_files = sorted((OUT / "goblins").glob("*/*.png"))
    ore_files = sorted((OUT / "ores").glob("*.png"))
    npc_files = sorted((OUT / "npcs").glob("*.png"))
    contact_sheet(hero_files, PREVIEW / "heroes.png", 88, 12)
    contact_sheet(gob_files, PREVIEW / "goblins.png", 84, 12)
    contact_sheet(ore_files, PREVIEW / "ores.png", 96, 8)
    contact_sheet(npc_files, PREVIEW / "npcs.png", 80, 8)
    print("heroes", len(hero_files), "goblins", len(gob_files), "ores", len(ore_files), "npcs", len(npc_files))
    # Sanity: every saved sprite has some opaque pixels and is not a tiny sliver.
    bad = []
    for p in list(hero_files) + list(gob_files) + list(ore_files) + list(npc_files):
        im = Image.open(p).convert("RGBA")
        arr = np.array(im)
        if arr[:, :, 3].max() < 200 or im.width < 8 or im.height < 8:
            bad.append(str(p))
    if bad:
        print("BAD CROPS", len(bad))
        for b in bad[:20]:
            print(" ", b)
        raise SystemExit(1)
    print("sprite extraction ok")


if __name__ == "__main__":
    main()
