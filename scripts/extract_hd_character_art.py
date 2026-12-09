"""
High-Precision VFX Chroma-Key Slicer & Sprite Sheet Builder for Mystery Revival RPG.
Extracts:
  1. 4 Party Hero Battle Sprites (facing LEFT) -> assets/concepts/hd_*.png
  2. 4 Supernatural Ghost / Boss Sprites (facing RIGHT) -> assets/concepts/hd_*.png
  3. 4 Overworld HD-2D Chibi 3x4 Walking Sheets (Down/Left/Right/Up) -> assets/concepts/ow_*_sheet.png
  4. Contact QA proof sheet on dark & light checkerboards -> assets/concepts/_hd_qa_proof.png
"""

from pathlib import Path
import numpy as np
from scipy import ndimage
from PIL import Image, ImageOps, ImageDraw

BRAIN = Path(r"C:\Users\20969\.gemini\antigravity\brain\54f151d9-d733-4961-800c-133354df081a")
OUT_DIR = Path(r"d:\Antigravity\iron-horizon\assets\concepts")
OUT_DIR.mkdir(parents=True, exist_ok=True)

HERO_SHEET = BRAIN / "battle_sprite_sheet_1796377548726.jpg"
GHOST_SHEET = BRAIN / "dark_supernatural_rpg_monster_spritesheet_1796377712779.jpg"
CHIBI_SHEET = BRAIN / "jrpg_chibi_sprite_sheet_1796377784511.jpg"


def chroma_key_rgba(rgb_arr: np.ndarray) -> Image.Image:
    """
    Removes #00FF00 background (including closed interior holes like spear/gatling gaps)
    while preserving cyan-black mist (Starved Ghost) and warm golden glow (Wang Xiaoming),
    and eliminating green JPEG edge spill on 1px dark pixel-art outlines.
    """
    r = rgb_arr[:, :, 0].astype(np.int32)
    g = rgb_arr[:, :, 1].astype(np.int32)
    b = rgb_arr[:, :, 2].astype(np.int32)
    max_rb = np.maximum(r, b)

    # 1. Pure/near-pure #00FF00 background seed (catches exterior + closed interior holes)
    bg_seed = (g > 205) & (r < 65) & (b < 65) & ((g - max_rb) > 145)

    # Grow into softer JPEG green pixels adjacent to seed
    soft_green = (g > 155) & ((g - max_rb) > 95) & (r < 95) & (b < 85)
    bg_mask = ndimage.binary_dilation(bg_seed, iterations=2) & soft_green
    bg_mask = bg_seed | bg_mask

    # 2. Boundary zone (up to 2px inside foreground edge next to transparent background)
    dilated_bg = ndimage.binary_dilation(bg_mask, iterations=2)
    edge_zone = dilated_bg & (~bg_mask)

    out_r = r.copy()
    out_g = g.copy()
    out_b = b.copy()
    alpha = np.where(bg_mask, 0, 255).astype(np.int32)

    # A) Dark outline pixels mixed with #00FF00 -> snap to transparent or crisp dark outline
    dark_mix = edge_zone & (max_rb < 58) & (g > max_rb + 18)
    mostly_bg = dark_mix & (g > 135)
    alpha[mostly_bg] = 0
    keep_dark = dark_mix & (~mostly_bg)
    out_g[keep_dark] = max_rb[keep_dark]

    # B) Cyan mist edge (Starved Ghost青黑色阴霾: B >= 55) -> smooth cyan alpha + despill green
    cyan_edge = edge_zone & (b >= 55) & (g > (b * 118) // 100)
    out_g[cyan_edge] = np.minimum(out_g[cyan_edge], (out_b[cyan_edge] * 115) // 100)
    # Estimate foreground opacity from B channel where green spill was heavy
    heavy_cyan_spill = cyan_edge & ((g - b) > 70)
    alpha[heavy_cyan_spill] = np.clip(out_b[heavy_cyan_spill] * 2, 0, 255)

    # C) Warm golden glow edge (Wang Xiaoming's rune cube: R >= 80, B < 65) -> warm gold + soft alpha
    gold_edge = edge_zone & (r >= 80) & (b < 65) & (g > r)
    out_g[gold_edge] = (out_r[gold_edge] * 90) // 100
    heavy_gold_spill = gold_edge & ((g - r) > 55)
    alpha[heavy_gold_spill] = np.clip((out_r[heavy_gold_spill] * 150) // 100, 0, 255)

    # D) General edge despill for any remaining green-tinted pixels on sprite perimeter
    rem_spill = (alpha > 0) & ((out_g - np.maximum(out_r, out_b)) > 28)
    # Do not despill genuine cyan interior where B is close to G; only where G >> max(R,B)
    rem_spill = rem_spill & (~((out_b > 65) & ((out_g - out_b) <= 48)))
    out_g[rem_spill] = np.maximum(out_r[rem_spill], out_b[rem_spill])

    # Remove tiny isolated 1-3 pixel dust specks floating in background
    fg = alpha > 20
    labeled, num = ndimage.label(fg)
    if num > 0:
        sizes = ndimage.sum(fg, labeled, range(1, num + 1))
        for idx, sz in enumerate(sizes, start=1):
            if sz < 12:
                alpha[labeled == idx] = 0

    rgba = np.stack(
        [
            np.clip(out_r, 0, 255).astype(np.uint8),
            np.clip(out_g, 0, 255).astype(np.uint8),
            np.clip(out_b, 0, 255).astype(np.uint8),
            np.clip(alpha, 0, 255).astype(np.uint8),
        ],
        axis=-1,
    )
    return Image.fromarray(rgba, mode="RGBA")


def crop_tight(img: Image.Image, pad: int = 4) -> Image.Image:
    bbox = img.getbbox()
    if not bbox:
        return img
    x0, y0, x1, y1 = bbox
    w, h = img.size
    cropped = img.crop((max(0, x0 - pad), max(0, y0 - pad), min(w, x1 + pad), min(h, y1 + pad)))
    return cropped


def extract_quadrants(sheet_path: Path, inset: int, configs: list[tuple[str, int, int, bool]]) -> dict[str, Image.Image]:
    """
    configs: list of (out_filename, row_idx, col_idx, flip_horizontal)
    """
    raw = np.array(Image.open(sheet_path).convert("RGB"))
    h, w, _ = raw.shape
    mh, mw = h // 2, w // 2
    results: dict[str, Image.Image] = {}

    for fname, r_idx, c_idx, do_flip in configs:
        y0 = r_idx * mh + inset
        y1 = (r_idx + 1) * mh - inset
        x0 = c_idx * mw + inset
        x1 = (c_idx + 1) * mw - inset
        quad = raw[y0:y1, x0:x1]
        rgba = chroma_key_rgba(quad)
        rgba = crop_tight(rgba, pad=4)
        if do_flip:
            rgba = ImageOps.mirror(rgba)
        out_path = OUT_DIR / fname
        rgba.save(out_path)
        results[fname] = rgba
        print(f"Saved {fname}: {rgba.size}")
    return results


def extract_chibi_sheets(sheet_path: Path) -> dict[str, Image.Image]:
    raw = np.array(Image.open(sheet_path).convert("RGB"))
    full_rgba = chroma_key_rgba(raw)
    arr = np.array(full_rgba)
    alpha = arr[:, :, 3] > 20

    # Find connected character blobs (dilate slightly so any detached glasses/wisps stay with character)
    grouped = ndimage.binary_dilation(alpha, iterations=5)
    labeled, num = ndimage.label(grouped)
    slices = ndimage.find_objects(labeled)

    blobs = []
    for sl in slices:
        if sl is None:
            continue
        ys, xs = sl
        bh = ys.stop - ys.start
        bw = xs.stop - xs.start
        if bh < 60 or bw < 40:
            continue
        cy = (ys.start + ys.stop) / 2.0
        cx = (xs.start + xs.stop) / 2.0
        sprite = crop_tight(full_rgba.crop((xs.start, ys.start, xs.stop, ys.stop)), pad=2)
        blobs.append((cy, cx, sprite))

    # Group into 4 rows by cy
    blobs.sort(key=lambda t: t[0])
    rows: list[list[tuple[float, float, Image.Image]]] = []
    for b in blobs:
        if not rows or abs(b[0] - rows[-1][0][0]) > 120:
            rows.append([b])
        else:
            rows[-1].append(b)

    for r in rows:
        r.sort(key=lambda t: t[1])

    print("Chibi rows detected:", [len(r) for r in rows])
    char_names = ["yang", "wang", "zhang", "hound"]
    preview_map: dict[str, Image.Image] = {}

    for idx, name in enumerate(char_names):
        cell_w = 148 if name == "hound" else 120
        cell_h = 132
        r = rows[idx]
        if name != "hound":
            # Columns in sheet: [Front1, Left1, Back1, Front2, Left2, Back2]
            front_a = r[0][2]
            left_a = r[1][2]
            back_a = r[2][2]
            front_b = r[3][2] if len(r) > 3 else front_a
            left_b = r[4][2] if len(r) > 4 else left_a
            back_b = r[5][2] if len(r) > 5 else back_a
        else:
            # Hound row has 5 sprites: [Front1, Left1, Front2, Back1, Back2]
            front_a = r[0][2]
            left_a = r[1][2]
            front_b = r[2][2] if len(r) > 2 else front_a
            left_b = left_a
            back_a = r[3][2] if len(r) > 3 else front_a
            back_b = r[4][2] if len(r) > 4 else back_a

        right_a = ImageOps.mirror(left_a)
        right_b = ImageOps.mirror(left_b)

        # Save standalone high-res directional previews for showcase UI
        front_a.save(OUT_DIR / f"hd_ow_{name}_down.png")
        left_a.save(OUT_DIR / f"hd_ow_{name}_left.png")
        right_a.save(OUT_DIR / f"hd_ow_{name}_right.png")
        back_a.save(OUT_DIR / f"hd_ow_{name}_up.png")

        # Build 3-col x 4-row RPG Maker walk sheet (0=Down, 1=Left, 2=Right, 3=Up)
        # Col 0 = Idle, Col 1 = Step A (-3px bob / subtle lean), Col 2 = Step B (-2px bob + alt frame)
        sheet = Image.new("RGBA", (cell_w * 3, cell_h * 4), (0, 0, 0, 0))
        dir_pairs = [
            (front_a, front_b),  # Row 0: Down
            (left_a, left_b),    # Row 1: Left
            (right_a, right_b),  # Row 2: Right
            (back_a, back_b),    # Row 3: Up
        ]

        for row_i, (idle_sp, alt_sp) in enumerate(dir_pairs):
            frames = [
                (idle_sp, 0, 0),
                (idle_sp, -1, -4),
                (alt_sp, 1, -3),
            ]
            for col_i, (sp, dx, dy) in enumerate(frames):
                # For hound, match vertical body height slightly tighter on front/back so side profile matches
                max_h = (cell_h - 24) if (name == "hound" and row_i in (0, 3)) else (cell_h - 8)
                scale = min((cell_w - 6) / sp.width, max_h / sp.height)
                nw = max(1, int(round(sp.width * scale)))
                nh = max(1, int(round(sp.height * scale)))
                resized = sp.resize((nw, nh), Image.Resampling.NEAREST)
                px = col_i * cell_w + (cell_w - nw) // 2 + dx
                py = row_i * cell_h + (cell_h - nh - 2) + dy
                sheet.alpha_composite(resized, (max(col_i * cell_w, px), max(row_i * cell_h, py)))

        out_sheet = OUT_DIR / f"ow_{name}_sheet.png"
        sheet.save(out_sheet)
        preview_map[f"ow_{name}"] = front_a
        print(f"Saved {out_sheet.name}: {sheet.size}")

    return preview_map


def build_qa_proof(heroes: dict[str, Image.Image], ghosts: dict[str, Image.Image], chibis: dict[str, Image.Image]) -> None:
    proof = Image.new("RGBA", (1280, 860), (22, 24, 32, 255))
    draw = ImageDraw.Draw(proof)
    # Checkerboard strips to expose any hidden fringe on both dark and mid tones
    for y in range(0, 860, 20):
        for x in range(0, 1280, 20):
            if ((x // 20) + (y // 20)) % 2 == 0:
                c = (32, 35, 46, 255) if x < 640 else (215, 220, 228, 255)
            else:
                c = (20, 22, 30, 255) if x < 640 else (188, 194, 205, 255)
            draw.rectangle([x, y, x + 19, y + 19], fill=c)

    # Row 1: 4 Heroes (on dark left + light right)
    x_cursor = 24
    for k, im in heroes.items():
        s = min(260 / im.width, 250 / im.height)
        ri = im.resize((int(im.width * s), int(im.height * s)), Image.Resampling.NEAREST)
        proof.alpha_composite(ri, (x_cursor, 270 - ri.height))
        x_cursor += 310

    # Row 2: 4 Ghosts
    x_cursor = 24
    for k, im in ghosts.items():
        s = min(260 / im.width, 260 / im.height)
        ri = im.resize((int(im.width * s), int(im.height * s)), Image.Resampling.NEAREST)
        proof.alpha_composite(ri, (x_cursor, 570 - ri.height))
        x_cursor += 310

    # Row 3: Chibis (4 chars x 3 views)
    x_cursor = 24
    for name in ["yang", "wang", "zhang", "hound"]:
        for view in ["down", "left", "up"]:
            im = Image.open(OUT_DIR / f"hd_ow_{name}_{view}.png")
            s = min(90 / im.width, 140 / im.height)
            ri = im.resize((int(im.width * s), int(im.height * s)), Image.Resampling.NEAREST)
            proof.alpha_composite(ri, (x_cursor, 830 - ri.height))
            x_cursor += 102

    out_p = OUT_DIR / "_hd_qa_proof.png"
    proof.save(out_p)
    print(f"Saved QA proof: {out_p}")


def main() -> None:
    heroes = extract_quadrants(
        HERO_SHEET,
        inset=10,
        configs=[
            ("hd_yang_jian.png", 0, 0, False),
            ("hd_wang_xiaoming.png", 0, 1, False),
            ("hd_zhang_wei.png", 1, 0, True),        # Flip right->left so all heroes face left!
            ("hd_nightmare_hound.png", 1, 1, True),  # Flip right->left so hound pounces left!
        ],
    )
    ghosts = extract_quadrants(
        GHOST_SHEET,
        inset=8,
        configs=[
            ("hd_knocking_elder.png", 0, 0, False),
            ("hd_starved_ghost.png", 0, 1, False),
            ("hd_headless_shadow.png", 1, 0, False),
            ("hd_candle_thrall.png", 1, 1, False),
        ],
    )
    chibis = extract_chibi_sheets(CHIBI_SHEET)
    build_qa_proof(heroes, ghosts, chibis)


if __name__ == "__main__":
    main()
