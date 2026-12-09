from pathlib import Path
import shutil
import numpy as np
from PIL import Image

BRAIN = Path(r"C:\Users\20969\.gemini\antigravity\brain\54f151d9-d733-4961-800c-133354df081a")
ASSETS = Path(r"d:\Antigravity\iron-horizon\assets")

# 1. Preserve existing white-coat Wang Xiaoming chibi sheet as ow_npc_wang.png (if not already copied!)
ow_wang = ASSETS / "ow_npc_wang.png"
if not ow_wang.exists():
    shutil.copy2(ASSETS / "ow_lin.png", ow_wang)
    print("Preserved ow_lin.png -> ow_npc_wang.png")

kain_bt = Image.open(ASSETS / "char_kain.png")
kain_ow = Image.open(ASSETS / "ow_kain.png")
print("Reference sizes -> char_kain:", kain_bt.size, "ow_kain:", kain_ow.size)


def remove_green(im: Image.Image, crop_tight=True) -> Image.Image:
    rgba = im.convert("RGBA")
    arr = np.array(rgba, dtype=np.int32)
    r, g, b = arr[..., 0], arr[..., 1], arr[..., 2]
    is_green = (g > 140) & (g > r + 42) & (g > b + 42)
    arr[is_green, 3] = 0
    fringe = (arr[..., 3] > 0) & (g > r + 16) & (g > b + 16)
    max_rb = np.maximum(r, b)
    arr[fringe, 1] = (g[fringe] + max_rb[fringe]) // 2
    out = Image.fromarray(np.clip(arr, 0, 255).astype(np.uint8))
    if crop_tight:
        bbox = out.getbbox()
        if bbox:
            out = out.crop(bbox)
    return out


sheet = Image.open(BRAIN / "feng_quan_wang_xiaoming_sprite_sheet_v2_1796558800200.jpg").convert("RGB")
w, h = sheet.size
print("Sheet size:", w, h)

# Quadrant 1: Top-Left -> Feng Quan Battle Sprite (char_lin.png)
fq_bt = remove_green(sheet.crop((8, 8, 504, 496)))
target_bt_h = kain_bt.height  # Match Yang Jian's exact pixel height (~122px)
bt_w = max(1, int(round(fq_bt.width * (target_bt_h / fq_bt.height))))
fq_bt_scaled = fq_bt.resize((bt_w, target_bt_h), Image.Resampling.NEAREST)
fq_bt_scaled.save(ASSETS / "char_lin.png", optimize=True)
print("Saved char_lin.png (Feng Quan):", fq_bt_scaled.size)

# Quadrant 2: Top-Right -> Wang Xiaoming Bust Portrait (portrait_wangxiaoming.png)
wxm_pt = remove_green(sheet.crop((512, 8, w - 8, 500)))
pt_h = 164
wxm_pt_scaled = wxm_pt.resize((int(round(wxm_pt.width * (pt_h / wxm_pt.height))), pt_h), Image.Resampling.NEAREST)
wxm_pt_scaled.save(ASSETS / "portrait_wangxiaoming.png", optimize=True)
print("Saved portrait_wangxiaoming.png:", wxm_pt_scaled.size)

# Quadrant 3: Bottom-Left -> Feng Quan Bust Portrait (portrait_fengquan.png)
fq_pt = remove_green(sheet.crop((8, 504, 496, h - 8)))
fq_pt_scaled = fq_pt.resize((int(round(fq_pt.width * (pt_h / fq_pt.height))), pt_h), Image.Resampling.NEAREST)
fq_pt_scaled.save(ASSETS / "portrait_fengquan.png", optimize=True)
print("Saved portrait_fengquan.png:", fq_pt_scaled.size)

# Quadrant 4: Bottom-Right -> Feng Quan 3x4 Chibi Walking Sheet (ow_lin.png)
# Detect connected components / row & col bands cleanly so every 1 of the 12 frames is centered in ow_kain's exact cell size!
q4 = remove_green(sheet.crop((500, 496, w - 4, h - 4)), crop_tight=False)
q4_arr = np.array(q4)
alpha = q4_arr[..., 3] > 20

# Find 4 row bands and 3 column bands via projection!
def find_bands(proj: np.ndarray, expected: int):
    active = np.where(proj > 3)[0]
    splits = np.where(np.diff(active) > 8)[0]
    starts = [active[0]] + [active[s + 1] for s in splits]
    ends = [active[s] + 1 for s in splits] + [active[-1] + 1]
    bands = list(zip(starts, ends))
    return bands

row_bands = find_bands(alpha.sum(axis=1), 4)
col_bands = find_bands(alpha.sum(axis=0), 3)
print("Chibi detected row_bands:", row_bands, "col_bands:", col_bands)

cell_w = kain_ow.width // 3
cell_h = kain_ow.height // 4
out_ow = Image.new("RGBA", (cell_w * 3, cell_h * 4), (0, 0, 0, 0))

for r_idx in range(4):
    ry0, ry1 = row_bands[r_idx]
    for c_idx in range(3):
        cx0, cx1 = col_bands[c_idx]
        sub = q4.crop((cx0, ry0, cx1, ry1))
        sb = sub.getbbox()
        if sb:
            sub = sub.crop(sb)
        # Scale chibi frame to ~88% of cell_h (matching ow_kain chibi height!) with bottom-aligned feet
        target_ch = int(round(cell_h * 0.88))
        scale = min((cell_w - 4) / max(1, sub.width), target_ch / max(1, sub.height))
        fw = max(1, int(round(sub.width * scale)))
        fh = max(1, int(round(sub.height * scale)))
        frame_im = sub.resize((fw, fh), Image.Resampling.NEAREST)
        dx = c_idx * cell_w + (cell_w - fw) // 2
        dy = r_idx * cell_h + (cell_h - fh - 2)
        out_ow.alpha_composite(frame_im, (dx, dy))

out_ow.save(ASSETS / "ow_lin.png", optimize=True)
print("Saved ow_lin.png (Feng Quan 3x4 chibi):", out_ow.size)
