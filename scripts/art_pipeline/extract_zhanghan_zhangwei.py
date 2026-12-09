from pathlib import Path
import numpy as np
from PIL import Image, ImageDraw, ImageFilter

BRAIN = Path(r"C:\Users\20969\.gemini\antigravity\brain\54f151d9-d733-4961-800c-133354df081a")
ASSETS = Path(r"d:\Antigravity\iron-horizon\assets")

kain_bt = Image.open(ASSETS / "char_kain.png")
kain_ow = Image.open(ASSETS / "ow_kain.png")


def remove_green(im: Image.Image, crop_tight=True) -> Image.Image:
    rgba = im.convert("RGBA")
    arr = np.array(rgba, dtype=np.int32)
    r, g, b = arr[..., 0], arr[..., 1], arr[..., 2]
    is_green = (g > 138) & (g > r + 42) & (g > b + 42)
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


sheet = Image.open(BRAIN / "zhang_han_wei_sheet_1796626216519.jpg").convert("RGB")
w, h = sheet.size
print("Sheet size:", w, h)

# 1. Top-Left: Zhang Han Battle Sprite (char_rex.png)
# Scale to 150px tall so his human body matches Yang Jian (122px) 1:1 while the Tattoo Demon towers overhead!
zh_bt_hi = remove_green(sheet.crop((6, 4, 504, 504)))
target_bt_h = 150
bt_w = max(1, int(round(zh_bt_hi.width * (target_bt_h / zh_bt_hi.height))))
zh_bt_scaled = zh_bt_hi.resize((bt_w, target_bt_h), Image.Resampling.NEAREST)
zh_bt_scaled.save(ASSETS / "char_rex.png", optimize=True)
print("Saved char_rex.png (Zhang Han):", zh_bt_scaled.size)

# 2. Top-Right: Casual Rich-Kid Zhang Wei Bust Portrait (portrait_zhangwei.png)
zw_pt = remove_green(sheet.crop((508, 4, w - 4, 504)))
pt_h = 164
zw_pt_scaled = zw_pt.resize((int(round(zw_pt.width * (pt_h / zw_pt.height))), pt_h), Image.Resampling.NEAREST)
zw_pt_scaled.save(ASSETS / "portrait_zhangwei.png", optimize=True)
print("Saved portrait_zhangwei.png:", zw_pt_scaled.size)

# 3. Bottom-Left: Zhang Han Bust Portrait (portrait_zhanghan.png)
zh_pt = remove_green(sheet.crop((4, 506, 502, h - 4)))
zh_pt_scaled = zh_pt.resize((int(round(zh_pt.width * (pt_h / zh_pt.height))), pt_h), Image.Resampling.NEAREST)
zh_pt_scaled.save(ASSETS / "portrait_zhanghan.png", optimize=True)
print("Saved portrait_zhanghan.png:", zh_pt_scaled.size)

# 4. Bottom-Right: Zhang Han 3x4 Chibi Walking Sheet (ow_rex.png)
q4 = remove_green(sheet.crop((534, 514, w - 4, h - 4)), crop_tight=False)
q4_arr = np.array(q4)
alpha = q4_arr[..., 3] > 20


def find_bands(proj: np.ndarray):
    active = np.where(proj > 5)[0]
    splits = np.where(np.diff(active) > 10)[0]
    starts = [active[0]] + [active[s + 1] for s in splits]
    ends = [active[s] + 1 for s in splits] + [active[-1] + 1]
    return [b for b in zip(starts, ends) if (b[1] - b[0]) > 20]


row_bands = find_bands(alpha.sum(axis=1))
col_bands = find_bands(alpha.sum(axis=0))
print("Zhang Han Chibi bands -> rows:", len(row_bands), "cols:", len(col_bands))

cell_w = kain_ow.width // 3
cell_h = kain_ow.height // 4
out_ow = Image.new("RGBA", (cell_w * 3, cell_h * 4), (0, 0, 0, 0))
out_zw_ow = Image.new("RGBA", (cell_w * 3, cell_h * 4), (0, 0, 0, 0))

for r_idx in range(min(4, len(row_bands))):
    ry0, ry1 = row_bands[r_idx]
    for c_idx in range(min(3, len(col_bands))):
        cx0, cx1 = col_bands[c_idx]
        sub = q4.crop((cx0, ry0, cx1, ry1))
        sb = sub.getbbox()
        if sb:
            sub = sub.crop(sb)
        target_ch = int(round(cell_h * 0.88))
        scale = min((cell_w - 4) / max(1, sub.width), target_ch / max(1, sub.height))
        fw = max(1, int(round(sub.width * scale)))
        fh = max(1, int(round(sub.height * scale)))
        frame_im = sub.resize((fw, fh), Image.Resampling.NEAREST)
        dx = c_idx * cell_w + (cell_w - fw) // 2
        dy = r_idx * cell_h + (cell_h - fh - 2)
        out_ow.alpha_composite(frame_im, (dx, dy))

        # Build Casual Rich-Kid Zhang Wei chibi (ow_npc_zhangwei.png):
        # Restyle dark jacket lower/sleeve accents to red-black designer hoodie + 24K gold chain & sunglasses glint!
        zw_arr = np.array(frame_im, dtype=np.int32)
        h_f, w_f = zw_arr.shape[:2]
        yy, xx = np.ogrid[:h_f, :w_f]
        # Torso region (45%..76% height): turn mid-dark grey jacket panels into stylish crimson-red hoodie trim
        torso = (yy >= int(h_f * 0.48)) & (yy <= int(h_f * 0.75)) & (zw_arr[..., 3] > 180)
        grey_jacket = torso & (zw_arr[..., 0] > 32) & (zw_arr[..., 0] < 95) & (np.abs(zw_arr[..., 0] - zw_arr[..., 2]) < 18)
        zw_arr[grey_jacket, 0] = np.clip(zw_arr[grey_jacket, 0] * 2 + 75, 130, 215)
        zw_arr[grey_jacket, 1] = np.clip(zw_arr[grey_jacket, 1] // 2, 18, 46)
        zw_arr[grey_jacket, 2] = np.clip(zw_arr[grey_jacket, 2] // 2 + 8, 22, 52)
        zw_im = Image.fromarray(np.clip(zw_arr, 0, 255).astype(np.uint8))
        zdraw = ImageDraw.Draw(zw_im)
        # Add chunky 24K gold chain necklace on front-facing (row 0) & side frames, plus gold sunglasses band on hair!
        cx_mid = w_f // 2
        if r_idx == 0:
            zdraw.rectangle((cx_mid - 7, int(h_f * 0.50), cx_mid + 7, int(h_f * 0.54)), fill=(255, 212, 64, 255))
            zdraw.rectangle((cx_mid - 11, int(h_f * 0.16), cx_mid + 11, int(h_f * 0.21)), fill=(240, 192, 52, 255))
        elif r_idx in (1, 2):
            off = -3 if r_idx == 1 else 3
            zdraw.rectangle((cx_mid + off - 4, int(h_f * 0.50), cx_mid + off + 4, int(h_f * 0.54)), fill=(255, 212, 64, 255))
        out_zw_ow.alpha_composite(zw_im, (dx, dy))

out_ow.save(ASSETS / "ow_rex.png", optimize=True)
out_zw_ow.save(ASSETS / "ow_npc_zhangwei.png", optimize=True)
print("Saved ow_rex.png (Zhang Han chibi) & ow_npc_zhangwei.png (Casual Rich-Kid Zhang Wei chibi):", out_ow.size)


# 5. Re-bake CG-06 (cg_xiaoqiang_club.png) so Zhang Han + Feng Quan + Yang Jian battle Undying Wang Xiaoqiang!
boss_sheet = Image.open(BRAIN / "boss_portrait_sheet_2x2_v2_1796538050256.jpg").convert("RGB")
fq_sheet = Image.open(BRAIN / "feng_quan_wang_xiaoming_sprite_sheet_v2_1796558800200.jpg").convert("RGB")
hero_sheet = Image.open(BRAIN / "battle_sprite_sheet_1796377548726.jpg").convert("RGB")

hi_xiaoqiang = remove_green(boss_sheet.crop((520, 8, 1016, 504)))
hi_kain = remove_green(hero_sheet.crop((10, 10, 500, 500)))
hi_fengquan = remove_green(fq_sheet.crop((8, 8, 504, 496)))


def paste_with_refl(canvas: Image.Image, sprite: Image.Image, x: int, y: int, refl_alpha=0.25):
    refl = sprite.transpose(Image.Transpose.FLIP_TOP_BOTTOM).resize(
        (sprite.width, max(12, int(sprite.height * 0.35))), Image.Resampling.BILINEAR
    ).filter(ImageFilter.GaussianBlur(2.2))
    ra = np.array(refl, dtype=np.float32)
    ra[..., 3] *= np.linspace(refl_alpha, 0.0, ra.shape[0])[:, None]
    canvas.alpha_composite(Image.fromarray(np.clip(ra, 0, 255).astype(np.uint8)), (x, y + sprite.height - 6))
    shd = Image.new("RGBA", (int(sprite.width * 0.9), 24), (0, 0, 0, 0))
    ImageDraw.Draw(shd).ellipse((0, 2, shd.width - 1, 22), fill=(4, 6, 12, 165))
    canvas.alpha_composite(shd.filter(ImageFilter.GaussianBlur(5)), (x + int(sprite.width * 0.05), y + sprite.height - 14))
    canvas.alpha_composite(sprite, (x, y))


bg_club = Image.open(BRAIN / "bunker_b07_battle_bg_1795599015694.jpg").convert("RGB").resize((960, 540), Image.Resampling.LANCZOS)
ca = np.array(bg_club, dtype=np.float32)
ca[..., 0] = np.clip(ca[..., 0] * 1.18 + 14, 0, 255)
ca[..., 1] = np.clip(ca[..., 1] * 0.78, 0, 255)
ca[..., 2] = np.clip(ca[..., 2] * 0.88 + 8, 0, 255)
cg6 = Image.fromarray(ca.astype(np.uint8)).convert("RGBA")
ImageDraw.Draw(cg6).rectangle((824, 248, 902, 316), fill=(42, 30, 34, 255), outline=(168, 126, 52, 220), width=2)

fx6 = Image.new("RGBA", (960, 540), (0, 0, 0, 0))
f6d = ImageDraw.Draw(fx6)
f6d.ellipse((120, 130, 455, 470), fill=(40, 215, 135, 68))
f6d.ellipse((460, 100, 820, 465), fill=(195, 22, 52, 85))
fx6 = fx6.filter(ImageFilter.GaussianBlur(18))
cg6 = Image.alpha_composite(cg6, fx6)

xq_s = hi_xiaoqiang.resize((258, int(hi_xiaoqiang.height * (258 / hi_xiaoqiang.width))), Image.Resampling.NEAREST)
fq_s = hi_fengquan.resize((208, int(hi_fengquan.height * (208 / hi_fengquan.width))), Image.Resampling.NEAREST)
kain_s = hi_kain.resize((228, int(hi_kain.height * (228 / hi_kain.width))), Image.Resampling.NEAREST)
zh_s = zh_bt_hi.resize((275, int(zh_bt_hi.height * (275 / zh_bt_hi.width))), Image.Resampling.NEAREST)

paste_with_refl(cg6, xq_s, 146, 172, 0.26)
paste_with_refl(cg6, fq_s, 725, 176, 0.20)
paste_with_refl(cg6, kain_s, 615, 198, 0.24)
paste_with_refl(cg6, zh_s, 458, 136, 0.28)

# Crimson-black Tattoo Claw slash streaks & golden gunfire sparks clashing toward Wang Xiaoqiang!
sp6 = Image.new("RGBA", (960, 540), (0, 0, 0, 0))
s6d = ImageDraw.Draw(sp6)
for dy in (-22, 0, 22):
    s6d.line([(486, 226 + dy), (320, 278 + dy // 2)], fill=(255, 38, 68, 210), width=4)
    s6d.line([(470, 258), (310, 294)], fill=(255, 232, 118, 235), width=2)

# Vignette
vy, vx = np.ogrid[:540, :960]
dist = np.clip((((vx - 480) / 480) ** 2 * 0.85 + ((vy - 270) / 270) ** 2 * 1.15 - 0.32) / 0.95, 0.0, 1.0)
va = np.zeros((540, 960, 4), dtype=np.uint8)
va[..., :3] = (14, 8, 16)
va[..., 3] = (dist * 150).astype(np.uint8)
cg6 = Image.alpha_composite(Image.alpha_composite(cg6, sp6), Image.fromarray(va))
cg6.convert("RGB").save(ASSETS / "cg_xiaoqiang_club.png", optimize=True)
print("Re-baked cg_xiaoqiang_club.png with Zhang Han (Tattoo Demon) + Yang Jian + Feng Quan!")
