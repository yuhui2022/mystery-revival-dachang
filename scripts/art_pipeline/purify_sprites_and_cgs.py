from pathlib import Path
import math
import numpy as np
from PIL import Image, ImageDraw, ImageEnhance, ImageFilter

ROOT = Path(r"d:\Antigravity\iron-horizon")
SOURCES = ROOT / "art_sources"
ASSETS = ROOT / "assets"
SCRATCH = Path(r"C:\Users\20969\.gemini\antigravity\brain\54f151d9-d733-4961-800c-133354df081a\scratch")
SCRATCH.mkdir(parents=True, exist_ok=True)


def remove_chroma_green(im: Image.Image) -> Image.Image:
    rgba = im.convert("RGBA")
    arr = np.array(rgba, dtype=np.int32)
    r, g, b, a = arr[..., 0], arr[..., 1], arr[..., 2], arr[..., 3]
    is_green = (g > 135) & (g > r + 42) & (g > b + 42)
    arr[is_green, 3] = 0
    fringe = (arr[..., 3] > 0) & (g > r + 18) & (g > b + 18)
    max_rb = np.maximum(r, b)
    arr[fringe, 1] = (g[fringe] + max_rb[fringe]) // 2
    out = Image.fromarray(np.clip(arr, 0, 255).astype(np.uint8))
    bbox = out.getbbox()
    return out.crop(bbox) if bbox else out


def add_cinematic_vignette(base: Image.Image, tint_rgba=(8, 12, 20, 145)) -> Image.Image:
    w, h = base.size
    vy, vx = np.ogrid[:h, :w]
    nx = (vx - w * 0.5) / (w * 0.5)
    ny = (vy - h * 0.5) / (h * 0.5)
    dist = np.clip((nx * nx * 0.85 + ny * ny * 1.15 - 0.32) / 0.95, 0.0, 1.0)
    va = np.zeros((h, w, 4), dtype=np.uint8)
    va[..., 0] = tint_rgba[0]
    va[..., 1] = tint_rgba[1]
    va[..., 2] = tint_rgba[2]
    va[..., 3] = (dist * tint_rgba[3]).astype(np.uint8)
    return Image.alpha_composite(base.convert("RGBA"), Image.fromarray(va))


def paste_with_reflection(canvas: Image.Image, sprite: Image.Image, x: int, y: int, refl_alpha=0.25):
    refl = sprite.transpose(Image.Transpose.FLIP_TOP_BOTTOM).resize(
        (sprite.width, max(12, int(sprite.height * 0.38))), Image.Resampling.BILINEAR
    ).filter(ImageFilter.GaussianBlur(2.2))
    ra = np.array(refl, dtype=np.float32)
    fade = np.linspace(refl_alpha, 0.0, ra.shape[0])[:, None]
    ra[..., 3] *= fade
    canvas.alpha_composite(Image.fromarray(np.clip(ra, 0, 255).astype(np.uint8)), (x, y + sprite.height - 6))
    shd = Image.new("RGBA", (int(sprite.width * 0.92), 26), (0, 0, 0, 0))
    sd = ImageDraw.Draw(shd)
    sd.ellipse((0, 2, shd.width - 1, 24), fill=(4, 6, 12, 165))
    shd = shd.filter(ImageFilter.GaussianBlur(5))
    canvas.alpha_composite(shd, (x + int(sprite.width * 0.04), y + sprite.height - 15))
    canvas.alpha_composite(sprite, (x, y))


# ==============================================================================
# 1. PURIFY BATTLE SPRITES (ZERO GUNS, ZERO SPEARS, DEADLOCKED HEADLESS SHADOW)
# ==============================================================================

# --- 1A. Yang Jian (char_kain.png): remove golden pistol & wooden spear, add Hand Ghost Eye + Crimson Domain Ripples ---
hero_sheet = Image.open(SOURCES / "battle_sprite_sheet_1796377548726.jpg").convert("RGB")
kain_raw = remove_chroma_green(hero_sheet.crop((10, 10, 500, 500)))
kain_122 = kain_raw.resize((int(round(kain_raw.width * (122 / kain_raw.height))), 122), Image.Resampling.NEAREST)
k_arr = np.array(kain_122)
kh, kw = k_arr.shape[:2]

# Remove golden pistol on left (x=0..21, y=20..44) and grip/slide overhang around hand
k_arr[18:46, 0:21, 3] = 0
k_arr[20:32, 20:25, 3] = 0
k_arr[38:46, 18:24, 3] = 0
# Remove any residual gold/yellow pistol pixels around hand (x=18..26, y=28..42)
for y in range(28, 42):
    for x in range(18, 26):
        r, g, b, a = k_arr[y, x]
        if a > 0 and (int(r) - int(b) > 22) and (int(g) - int(b) > 12):
            k_arr[y, x, 3] = 0

# Remove wooden spear above left hand (x >= 84, y=0..53)
k_arr[0:54, 83:kw, 3] = 0
# Remove spear diagonal shaft below left hand (from (84, 61) down-left to (61, 117))
for y in range(54, kh):
    # Diagonal center of spear shaft
    sx = 113.5 - y * 0.445
    for x in range(max(0, int(sx - 6)), min(kw, int(sx + 7))):
        if y < 62 and x < 88:
            # Keep clenched pale left hand (x=82..90, y=54..62), erase only brown shaft protruding
            r, g, b, a = k_arr[y, x]
            if a > 0 and (int(r) - int(b) > 10) and int(r) < 165:
                k_arr[y, x, 3] = 0
        else:
            r, g, b, a = k_arr[y, x]
            if a == 0:
                continue
            # Everything outside coat/boot silhouette OR warm-brown spear wood
            is_brown_wood = (int(r) - int(b) > 8) and (int(r) > int(g) - 4)
            is_right_of_coat = (y < 78 and x >= 78) or (y >= 98 and x >= 60 and x <= 68)
            if is_brown_wood or is_right_of_coat:
                # Don't erase crimson coat flames (r >> g + 35)
                if not (int(r) > 110 and int(r) - int(g) > 45):
                    k_arr[y, x, 3] = 0

# Clean isolated floating spear pixels on far right (x >= 91)
k_arr[0:kh, 91:kw, 3] = 0

kain_clean = Image.fromarray(k_arr)
kd = ImageDraw.Draw(kain_clean)
# Sculpt Yang Jian's raised pale unarmed hand + outstretched fingers pointing left-up
# Wrist at (22..26, 33..37), open palm & fingers at (15..22, 30..37)
kd.rectangle((18, 32, 24, 37), fill=(182, 188, 198, 255), outline=(22, 20, 28, 255))
kd.line([(18, 32), (14, 30)], fill=(198, 204, 214, 255), width=1)
kd.line([(18, 34), (13, 33)], fill=(198, 204, 214, 255), width=1)
kd.line([(18, 36), (14, 36)], fill=(170, 176, 188, 255), width=1)
# Glowing blood-red Ghost Eye on the back of his raised hand!
kd.rectangle((19, 33, 21, 35), fill=(225, 22, 46, 255))
kd.point((20, 34), fill=(255, 220, 225, 255))
# Crisp pixelated concentric crimson Ghost-Domain spatial distortion ripples around his hand!
kd.arc((6, 22, 24, 42), start=125, end=235, fill=(255, 42, 68, 225), width=1)
kd.arc((2, 19, 26, 45), start=138, end=222, fill=(210, 22, 48, 175), width=1)
kd.arc((10, 26, 22, 39), start=115, end=245, fill=(255, 130, 145, 235), width=1)
# Subtle crimson aura sparks
for px, py, col in [(8, 27, (255, 78, 98, 230)), (5, 34, (255, 42, 68, 200)), (10, 40, (220, 28, 52, 210))]:
    kd.point((px, py), fill=col)

# Crop empty right margin left by spear removal
k_bbox = kain_clean.getbbox()
kain_clean = kain_clean.crop(k_bbox)
kain_clean.save(ASSETS / "char_kain.png", optimize=True)
print("Saved unarmed char_kain.png:", kain_clean.size)


# --- 1B. Feng Quan (char_lin.png): load fresh from SOURCES, remove revolver, add Ghost Fog channeling palm ---
fq_sheet = Image.open(SOURCES / "feng_quan_wang_xiaoming_sprite_sheet_v2_1796558800200.jpg").convert("RGB")
lin_raw = remove_chroma_green(fq_sheet.crop((8, 8, 504, 496)))
lin_im = lin_raw.resize((int(round(lin_raw.width * (122 / lin_raw.height))), 122), Image.Resampling.NEAREST)
l_arr = np.array(lin_im)
# Erase revolver barrel, cylinder, grip (x=0..33, y=12..34) & lower grip tip (x=30..37, y=28..35)
l_arr[10:35, 0:34, 3] = 0
l_arr[28:36, 30:38, 3] = 0
# Clean upper revolver hammer near x=33..37, y=14..21
l_arr[14:22, 32:38, 3] = 0

lin_clean = Image.fromarray(l_arr)
ld = ImageDraw.Draw(lin_clean)
# Draw open gloved hand thrust forward channeling pale-cyan Ghost Fog (matching his left hand style!)
ld.rectangle((30, 22, 35, 27), fill=(46, 56, 60, 255), outline=(14, 18, 20, 255))
ld.line([(30, 22), (26, 20)], fill=(68, 82, 86, 255), width=1)
ld.line([(30, 24), (25, 23)], fill=(68, 82, 86, 255), width=1)
ld.line([(30, 26), (26, 26)], fill=(52, 64, 68, 255), width=1)
# Swirling pixelated pale-cyan Ghost Fog erupting leftward from his palm!
fog_layer = Image.new("RGBA", lin_clean.size, (0, 0, 0, 0))
fd = ImageDraw.Draw(fog_layer)
fd.ellipse((14, 15, 32, 31), fill=(94, 198, 190, 155))
fd.ellipse((18, 18, 30, 28), fill=(176, 242, 236, 205))
# Swirling fog ribbon curls
for pts, col, w in [
    ([(28, 21), (20, 14), (11, 16), (6, 22)], (152, 232, 224, 225), 2),
    ([(27, 26), (18, 30), (10, 28), (5, 24)], (92, 188, 180, 210), 2),
    ([(24, 22), (16, 20), (11, 22)], (215, 252, 248, 235), 1),
]:
    fd.line(pts, fill=col, width=w)
lin_clean = Image.alpha_composite(lin_clean, fog_layer)
lin_clean = lin_clean.crop(lin_clean.getbbox())
lin_clean.save(ASSETS / "char_lin.png", optimize=True)
print("Saved unarmed char_lin.png:", lin_clean.size)


# --- 1C. Zhang Han (char_rex.png): load fresh from SOURCES, remove pistol, wrap fist in Tattoo Demon Shadow Claws ---
zh_sheet = Image.open(SOURCES / "zhang_han_wei_sheet_1796626216519.jpg").convert("RGB")
rex_raw = remove_chroma_green(zh_sheet.crop((6, 4, 504, 504)))
rex_im = rex_raw.resize((int(round(rex_raw.width * (150 / rex_raw.height))), 150), Image.Resampling.NEAREST)
r_arr = np.array(rex_im)
# Erase pistol barrel, slide, trigger & grip (x=0..25, y=46..68) & top/bottom overhang around hand
r_arr[44:70, 0:26, 3] = 0
r_arr[46:56, 24:29, 3] = 0
r_arr[62:70, 22:29, 3] = 0

rex_clean = Image.fromarray(r_arr)
rd = ImageDraw.Draw(rex_clean)
# Sculpt Zhang Han's tense unarmed fist / grasping hand at (23..30, 56..63)
rd.rectangle((24, 56, 29, 62), fill=(214, 154, 118, 255), outline=(28, 18, 20, 255))
rd.line([(24, 57), (21, 55)], fill=(224, 168, 130, 255), width=1)
rd.line([(24, 59), (20, 59)], fill=(214, 154, 118, 255), width=1)
rd.line([(24, 61), (21, 62)], fill=(176, 118, 88, 255), width=1)
# Pitch-black & crimson Tattoo Demon Shadow Claws flaring around his outstretched fist!
claw_layer = Image.new("RGBA", rex_clean.size, (0, 0, 0, 0))
cd = ImageDraw.Draw(claw_layer)
cd.polygon([(24, 55), (14, 48), (18, 55), (10, 57), (17, 60), (13, 66), (24, 63)], fill=(18, 8, 22, 235))
cd.line([(23, 56), (14, 49)], fill=(225, 28, 56, 230), width=1)
cd.line([(22, 59), (11, 57)], fill=(255, 52, 78, 240), width=1)
cd.line([(23, 62), (14, 65)], fill=(210, 24, 48, 220), width=1)
rex_clean = Image.alpha_composite(rex_clean, claw_layer)
rex_clean = rex_clean.crop(rex_clean.getbbox())
rex_clean.save(ASSETS / "char_rex.png", optimize=True)
print("Saved unarmed char_rex.png:", rex_clean.size)


# --- 1D. Deadlocked Headless Ghost Shadow (char_bolt.png): flip headless_fiend LEFT, remove mannequin head, add Ghost Rope & crimson control threads ---
hl_im = Image.open(ASSETS / "enemy_headless_fiend.png").convert("RGBA").transpose(Image.Transpose.FLIP_LEFT_RIGHT)
# In flipped image (113x154): outstretched claw hand is on LEFT (x=0..28, y=50..74),
# mannequin head is on RIGHT (x=76..102, y=60..88)
h_arr = np.array(hl_im, dtype=np.int32)
hh, hw = h_arr.shape[:2]

# Remove the pale white mannequin head on right (x=76..102, y=60..88) where pixels are bright grey/white
for y in range(58, 90):
    for x in range(74, min(hw, 106)):
        r, g, b, a = h_arr[y, x]
        if a > 0 and (r + g + b) > 255:
            # Convert bright mannequin head pixels into pitch-black shadow silhouette inside torso/arm, or transparent outside
            if x < 92 and y > 62 and y < 86:
                h_arr[y, x] = [16, 14, 24, 255]
            else:
                h_arr[y, x, 3] = 0

# Transform entire entity into an eerie pitch-black Deadlocked Ghost Shadow with subtle indigo rim + crimson neck wisps!
for y in range(hh):
    for x in range(hw):
        r, g, b, a = h_arr[y, x]
        if a == 0:
            continue
        # Keep dramatic crimson neck tendrils glowing red
        if r > g + 26 and r > b + 20 and y < 52:
            h_arr[y, x, 0] = min(255, int(r * 1.25))
            h_arr[y, x, 1] = int(g * 0.65)
            h_arr[y, x, 2] = int(b * 0.75)
        else:
            # Darken into eerie pitch-black shadow entity (preserving pixel shading relief!)
            lum = (r * 0.3 + g * 0.59 + b * 0.11)
            h_arr[y, x, 0] = int(np.clip(lum * 0.24 + 4, 6, 62))
            h_arr[y, x, 1] = int(np.clip(lum * 0.22 + 4, 6, 58))
            h_arr[y, x, 2] = int(np.clip(lum * 0.34 + 10, 12, 86))

bolt_shadow = Image.fromarray(np.clip(h_arr, 0, 255).astype(np.uint8))
bd = ImageDraw.Draw(bolt_shadow)
# Paint braided ancient hemp Ghost Rope (鬼绳) noose hovering & dangling from severed neck (center x=65, y=32..56)
bd.line([(65, 6), (65, 36)], fill=(58, 42, 24, 255), width=3)
bd.line([(65, 6), (65, 36)], fill=(178, 142, 88, 255), width=1)
# Braided noose knot + loop around severed collar
bd.ellipse((55, 32, 75, 48), outline=(172, 134, 78, 255), width=2)
bd.ellipse((56, 33, 74, 47), outline=(88, 62, 34, 255), width=1)
# Glowing crimson Ghost-Eye deadlocked control threads inside torso & outstretched left shadow claw!
bd.line([(64, 42), (56, 62), (38, 62), (16, 60)], fill=(235, 32, 58, 195), width=1)
bd.line([(64, 46), (60, 74), (48, 92)], fill=(200, 24, 48, 165), width=1)
# Resize to height 128px to stand cleanly alongside Yang Jian & Feng Quan
bolt_128 = bolt_shadow.resize((int(round(bolt_shadow.width * (128 / bolt_shadow.height))), 128), Image.Resampling.NEAREST)
bolt_128 = bolt_128.crop(bolt_128.getbbox())
bolt_128.save(ASSETS / "char_bolt.png", optimize=True)
print("Saved Deadlocked Headless Shadow char_bolt.png:", bolt_128.size)


# ==============================================================================
# 2. GENERATE DEADLOCKED HEADLESS SHADOW 4-DIRECTION OVERWORLD SHEET (ow_bolt.png)
# ==============================================================================
# Format: 360x528 (3 cols x 4 rows, each frame 120x132), 0=Down, 1=Left, 2=Right, 3=Up
fw, fh = 120, 132
ow_bolt = Image.new("RGBA", (fw * 3, fh * 4), (0, 0, 0, 0))

for row in range(4):  # 0=Down, 1=Left, 2=Right, 3=Up
    for col in range(3):
        # Build crisp 30x33 pixel-art frame then upscale 4x NEAREST to 120x132!
        f = Image.new("RGBA", (30, 33), (0, 0, 0, 0))
        fd = ImageDraw.Draw(f)
        stride = -1 if col == 0 else (1 if col == 2 else 0)
        sway = -1 if col == 0 else (1 if col == 2 else 0)

        # Shadowy legs
        lx1 = 11 + (stride if row in (1, 2) else 0)
        lx2 = 16 - (stride if row in (1, 2) else 0)
        ly1 = 26 + (stride if row in (0, 3) else 0)
        ly2 = 26 - (stride if row in (0, 3) else 0)
        fd.rectangle((lx1, ly1, lx1 + 2, 31), fill=(12, 10, 18, 255))
        fd.rectangle((lx2, ly2, lx2 + 2, 31), fill=(12, 10, 18, 255))

        # Pitch-black ragged headless trench/suit torso
        tx = 9 if row in (0, 3) else 10
        tw = 11 if row in (0, 3) else 9
        fd.rectangle((tx - 1, 13, tx + tw + 1, 26), fill=(8, 6, 14, 255))
        fd.rectangle((tx, 14, tx + tw, 25), fill=(22, 18, 32, 255))
        # Subtle indigo shadow highlight
        fd.rectangle((tx + 1, 14, tx + 2, 23), fill=(42, 36, 60, 255))

        # Elongated shadowy arms
        if row == 1:  # Left
            fd.line([(10, 16), (4, 19 + stride)], fill=(12, 10, 18, 255), width=2)
            fd.point((3, 19 + stride), fill=(210, 36, 58, 220))
        elif row == 2:  # Right
            fd.line([(19, 16), (25, 19 + stride)], fill=(12, 10, 18, 255), width=2)
            fd.point((26, 19 + stride), fill=(210, 36, 58, 220))
        else:  # Down / Up
            fd.rectangle((7, 15, 8, 23 + stride), fill=(12, 10, 18, 255))
            fd.rectangle((21, 15, 22, 23 - stride), fill=(12, 10, 18, 255))

        # Severed neck crimson wisps (NO HEAD!)
        fd.rectangle((12, 11, 17, 13), fill=(140, 18, 36, 255))
        fd.line([(13, 11), (11 + sway, 7)], fill=(185, 24, 46, 230), width=1)
        fd.line([(15, 11), (16 + sway, 6)], fill=(225, 36, 58, 240), width=1)
        fd.line([(17, 11), (19 + sway, 8)], fill=(150, 20, 40, 210), width=1)

        # Hovering braided hemp Ghost Rope (鬼绳) noose above severed neck!
        fd.line([(15, 1), (15 + sway, 9)], fill=(168, 132, 78, 255), width=1)
        fd.ellipse((12 + sway, 8, 18 + sway, 13), outline=(182, 144, 88, 255), width=1)

        # Faint crimson deadlocked control thread on chest (when facing Down/Left/Right)
        if row != 3:
            fd.line([(15, 14), (15, 20)], fill=(215, 32, 54, 190), width=1)

        up = f.resize((fw, fh), Image.Resampling.NEAREST)
        ow_bolt.paste(up, (col * fw, row * fh))

ow_bolt.save(ASSETS / "ow_bolt.png", optimize=True)
print("Saved Deadlocked Headless Shadow ow_bolt.png:", ow_bolt.size)


# ==============================================================================
# 3. RE-BAKE ALL 5 GUN-FREE EVENT CGs!
# ==============================================================================

# --- CG-03: cg_furen_mall.png (erase golden revolver cleanly + paint glowing Hand Ghost Eye & Crimson Domain ripples!) ---
# Extract fresh from yang_jian_hd2d_event_cg_grid so script is 100% idempotent
cg_grid = Image.open(SOURCES / "yang_jian_hd2d_event_cg_grid_1796459597269.jpg").convert("RGB")
gw, gh = cg_grid.size
# Bottom-left quadrant is Furen Mall
mall = cg_grid.crop((0, gh // 2 + 2, gw // 2 - 2, gh)).resize((960, 540), Image.Resampling.LANCZOS).convert("RGBA")
m_arr = np.array(mall)

# Cleanly inpaint revolver box (x=612..682, y=234..274) using clean dark shadowed wall just below/above!
# Sample clean dark ambient background at y=282..298, x=612..666
bg_strip = m_arr[282:298, 612:666, :3].astype(np.float32)
bg_col_mean = bg_strip.mean(axis=0)  # shape (54, 3)

for y in range(234, 275):
    for x in range(612, 684):
        # Preserve Yang Jian's actual skin hand at x >= 668, y >= 256
        if x >= 668 and y >= 256:
            continue
        r, g, b = int(m_arr[y, x, 0]), int(m_arr[y, x, 1]), int(m_arr[y, x, 2])
        # Revolver pixels are brighter/warmer than the near-black mall alcove behind it
        if x < 668 or (y < 258 and (r + g + b) > 52):
            ref_x = min(53, max(0, x - 612))
            base_c = bg_col_mean[ref_x].copy()
            # Subtle vertical dark gradient matching upper alcove
            dark_fac = 0.86 + 0.14 * ((y - 234) / 41.0)
            # Add tiny natural film grain so it blends invisibly
            noise = ((x * 37 + y * 17) % 7) - 3
            m_arr[y, x, 0] = int(np.clip(base_c[0] * dark_fac + noise, 6, 40))
            m_arr[y, x, 1] = int(np.clip(base_c[1] * dark_fac + noise, 8, 38))
            m_arr[y, x, 2] = int(np.clip(base_c[2] * dark_fac + noise, 10, 42))

# Also smooth any remaining gold trigger/guard pixels just left of his fingers (x=654..672, y=258..276)
for y in range(258, 276):
    for x in range(652, 671):
        r, g, b = int(m_arr[y, x, 0]), int(m_arr[y, x, 1]), int(m_arr[y, x, 2])
        if (r > 58 and g > 44 and r - b > 14):
            m_arr[y, x, 0] = 16
            m_arr[y, x, 1] = 15
            m_arr[y, x, 2] = 18

mall = Image.fromarray(m_arr)

# Paint blazing Crimson Hand-Back Ghost Eye + Spatial-Distortion Ripples radiating toward the Headless Ghost!
fx_mall = Image.new("RGBA", (960, 540), (0, 0, 0, 0))
fmd = ImageDraw.Draw(fx_mall)
hx, hy = 674, 266
fmd.ellipse((hx - 36, hy - 36, hx + 36, hy + 36), fill=(255, 22, 46, 115))
fmd.ellipse((hx - 18, hy - 18, hx + 18, hy + 18), fill=(255, 58, 78, 165))
fx_mall = fx_mall.filter(ImageFilter.GaussianBlur(10))
mall = Image.alpha_composite(mall, fx_mall)

ring_mall = Image.new("RGBA", (960, 540), (0, 0, 0, 0))
rmd = ImageDraw.Draw(ring_mall)
# Concentric crimson spatial distortion ripples expanding leftward from Yang Jian's hand!
rmd.arc((hx - 62, hy - 48, hx + 14, hy + 48), start=115, end=245, fill=(255, 42, 68, 220), width=3)
rmd.arc((hx - 92, hy - 66, hx + 18, hy + 66), start=128, end=232, fill=(230, 26, 52, 165), width=2)
rmd.arc((hx - 36, hy - 28, hx + 10, hy + 28), start=105, end=255, fill=(255, 165, 175, 235), width=2)
# Crisp crimson vertical Ghost Eye on the back of his outstretched hand!
rmd.ellipse((hx - 5, hy - 7, hx + 5, hy + 7), fill=(220, 18, 40, 255), outline=(45, 6, 12, 255), width=1)
rmd.ellipse((hx - 2, hy - 4, hx + 2, hy + 4), fill=(255, 230, 235, 255))
mall = Image.alpha_composite(mall, ring_mall)
mall.convert("RGB").save(ASSETS / "cg_furen_mall.png", optimize=True)
print("Saved gun-free cg_furen_mall.png")


# Load high-res sources for CG-05, CG-06, CG-07, CG-08
veh_sheet = Image.open(SOURCES / "arcade_vehicles_weapons_sheet_1796455587585.jpg").convert("RGB")
mon_sheet = Image.open(SOURCES / "dark_supernatural_rpg_monster_spritesheet_1796377712779.jpg").convert("RGB")
mir_sheet = Image.open(SOURCES / "hd2d_sprite_portrait_sheet_1796455683715.jpg").convert("RGB")
boss_sheet = Image.open(SOURCES / "boss_portrait_sheet_2x2_v2_1796538050256.jpg").convert("RGB")
bs_arr = np.array(boss_sheet)
bsw, bsh = boss_sheet.size
mid_x = (bsw // 2 - 20) + int(np.argmin(bs_arr[:, bsw // 2 - 20 : bsw // 2 + 20, :].mean(axis=(0, 2))))
mid_y = (bsh // 2 - 20) + int(np.argmin(bs_arr[bsh // 2 - 20 : bsh // 2 + 20, :, :].mean(axis=(1, 2))))

hi_bus = remove_chroma_green(veh_sheet.crop((20, 305, 1004, 608)))
hi_coffin_cannon = remove_chroma_green(veh_sheet.crop((265, 835, 610, 1015)))
hi_starved = remove_chroma_green(mon_sheet.crop((512, 10, 1014, 505)))
hi_mirror = remove_chroma_green(mir_sheet.crop((10, 10, 500, 500)))
hi_xiaoqiang = remove_chroma_green(boss_sheet.crop((mid_x + 8, 8, bsw - 8, mid_y - 8)))


# --- CG-05: cg_ghost_bus.png (unarmed Yang Jian silhouette watching Ghost Bus 4444) ---
bg_hwy = Image.open(SOURCES / "dachang_city_battle_bg_1795676028104.jpg").convert("RGBA").resize((960, 540), Image.Resampling.LANCZOS)
bg_hwy = ImageEnhance.Contrast(bg_hwy).enhance(1.15)
bus_scaled = hi_bus.resize((520, int(hi_bus.height * (520 / hi_bus.width))), Image.Resampling.LANCZOS)

beam_layer = Image.new("RGBA", (960, 540), (0, 0, 0, 0))
bdraw = ImageDraw.Draw(beam_layer)
bx, by = 365, 228
bdraw.polygon([(bx + 26, by + 118), (0, 345), (0, 515), (bx + 42, by + 140)], fill=(255, 210, 130, 82))
bdraw.polygon([(bx + 26, by + 122), (40, 385), (40, 468), (bx + 38, by + 136)], fill=(255, 242, 185, 95))
bdraw.ellipse((bx + 18, by + 8, bx + 115, by + 58), fill=(255, 32, 48, 95))
beam_layer = beam_layer.filter(ImageFilter.GaussianBlur(10))

paste_with_reflection(bg_hwy, bus_scaled, bx, by, refl_alpha=0.30)
bg_hwy = Image.alpha_composite(bg_hwy, beam_layer)

kain_fg = kain_clean.transpose(Image.Transpose.FLIP_LEFT_RIGHT)
kain_fg = kain_fg.resize((175, int(kain_fg.height * (175 / kain_fg.width))), Image.Resampling.NEAREST)
ka = np.array(kain_fg, dtype=np.float32)
ka[..., :3] *= 0.72
kain_sil = Image.fromarray(np.clip(ka, 0, 255).astype(np.uint8))
paste_with_reflection(bg_hwy, kain_sil, 88, 254, refl_alpha=0.22)

mist = Image.new("RGBA", (960, 540), (0, 0, 0, 0))
md = ImageDraw.Draw(mist)
md.ellipse((-120, 350, 580, 560), fill=(36, 165, 160, 42))
md.ellipse((420, 360, 1080, 570), fill=(26, 135, 145, 48))
mist = mist.filter(ImageFilter.GaussianBlur(22))
bg_hwy = add_cinematic_vignette(Image.alpha_composite(bg_hwy, mist), (6, 12, 18, 150))
bg_hwy.convert("RGB").save(ASSETS / "cg_ghost_bus.png", optimize=True)
print("Saved gun-free cg_ghost_bus.png")


# --- CG-06: cg_xiaoqiang_club.png (Unarmed Zhang Han Tattoo Demon + Unarmed Yang Jian + Unarmed Feng Quan vs Wang Xiaoqiang!) ---
bg_club = Image.open(SOURCES / "bunker_b07_battle_bg_1795599015694.jpg").convert("RGB").resize((960, 540), Image.Resampling.LANCZOS)
ca = np.array(bg_club, dtype=np.float32)
ca[..., 0] = np.clip(ca[..., 0] * 1.18 + 14, 0, 255)
ca[..., 1] = np.clip(ca[..., 1] * 0.78, 0, 255)
ca[..., 2] = np.clip(ca[..., 2] * 0.88 + 8, 0, 255)
cg6 = Image.fromarray(ca.astype(np.uint8)).convert("RGBA")
c6_patch = ImageDraw.Draw(cg6)
c6_patch.rectangle((824, 248, 902, 316), fill=(42, 30, 34, 255), outline=(168, 126, 52, 220), width=2)

fx6 = Image.new("RGBA", (960, 540), (0, 0, 0, 0))
f6d = ImageDraw.Draw(fx6)
f6d.ellipse((120, 120, 460, 470), fill=(40, 215, 135, 65))
f6d.ellipse((165, 165, 420, 445), fill=(225, 32, 58, 72))
# Supernatural Crimson Ghost-Domain + Cyan Ghost-Fog clash glow on right!
f6d.ellipse((480, 185, 760, 420), fill=(220, 28, 56, 85))
f6d.ellipse((740, 180, 940, 380), fill=(72, 215, 205, 75))
fx6 = fx6.filter(ImageFilter.GaussianBlur(18))
cg6 = Image.alpha_composite(cg6, fx6)

xq_big = hi_xiaoqiang.resize((265, int(hi_xiaoqiang.height * (265 / hi_xiaoqiang.width))), Image.Resampling.NEAREST)
rex_big = rex_clean.resize((int(rex_clean.width * (276 / rex_clean.height)), 276), Image.Resampling.NEAREST)
kain_mid = kain_clean.resize((int(kain_clean.width * (232 / kain_clean.height)), 232), Image.Resampling.NEAREST)

paste_with_reflection(cg6, xq_big, 152, 168, refl_alpha=0.26)
paste_with_reflection(cg6, kain_mid, 686, 198, refl_alpha=0.24)
paste_with_reflection(cg6, rex_big, 488, 158, refl_alpha=0.28)

# Supernatural Crimson Ghost-Eye Distortion Beam & Tattoo Demon Claw Slash (ZERO bullet tracers!)
sparks6 = Image.new("RGBA", (960, 540), (0, 0, 0, 0))
s6d = ImageDraw.Draw(sparks6)
for dy, col, w in [(-10, (255, 42, 68, 215), 5), (0, (255, 140, 155, 245), 3), (12, (195, 22, 48, 205), 4)]:
    s6d.line([(496, 266 + dy // 2), (326, 272 + dy)], fill=col, width=w)
# Crimson slash arcs hitting Wang Xiaoqiang's ribcage
s6d.arc((278, 220, 378, 330), start=220, end=330, fill=(255, 58, 82, 235), width=4)
s6d.arc((292, 232, 392, 342), start=230, end=325, fill=(255, 210, 218, 225), width=2)
cg6 = add_cinematic_vignette(Image.alpha_composite(cg6, sparks6), (14, 8, 16, 155))
cg6.convert("RGB").save(ASSETS / "cg_xiaoqiang_club.png", optimize=True)
print("Saved gun-free cg_xiaoqiang_club.png")


# --- CG-07: cg_hanging_revival.png (Unarmed Yang Jian suspended before Bronze Mirror with Headless Shadow!) ---
cg7 = Image.open(SOURCES / "bg_mansion_1796538047838.jpg").convert("RGBA").resize((960, 540), Image.Resampling.LANCZOS)
cg7 = ImageEnhance.Brightness(cg7).enhance(0.82)

aura7 = Image.new("RGBA", (960, 540), (0, 0, 0, 0))
a7d = ImageDraw.Draw(aura7)
a7d.ellipse((175, 130, 465, 470), fill=(52, 230, 215, 92))
a7d.polygon([(520, 0), (650, 0), (710, 500), (460, 500)], fill=(235, 24, 48, 96))
a7d.ellipse((490, 95, 690, 390), fill=(255, 38, 64, 105))
aura7 = aura7.filter(ImageFilter.GaussianBlur(20))
cg7 = Image.alpha_composite(cg7, aura7)

rope_layer = Image.new("RGBA", (960, 540), (0, 0, 0, 0))
rd7 = ImageDraw.Draw(rope_layer)
rd7.line([(586, 0), (586, 156)], fill=(42, 28, 18, 255), width=7)
rd7.line([(585, 0), (585, 156)], fill=(158, 124, 78, 255), width=3)
cg7 = Image.alpha_composite(cg7, rope_layer)

mirror_big = hi_mirror.resize((250, int(hi_mirror.height * (250 / hi_mirror.width))), Image.Resampling.NEAREST)
paste_with_reflection(cg7, mirror_big, 210, 178, refl_alpha=0.30)

# Pitch-black Deadlocked Headless Shadow rising beneath Yang Jian's feet!
shadow_sub = bolt_128.resize((int(bolt_128.width * (245 / bolt_128.height)), 245), Image.Resampling.NEAREST)
sa = np.array(shadow_sub, dtype=np.float32)
sa[..., 3] *= 0.86
cg7.alpha_composite(Image.fromarray(sa.astype(np.uint8)), (538, 198))

# Suspended Unarmed Yang Jian awakening in crimson resurrection!
kain_hang = kain_clean.resize((int(kain_clean.width * (255 / kain_clean.height)), 255), Image.Resampling.NEAREST)
cg7.alpha_composite(kain_hang, (492, 108))

kh_np = np.array(kain_hang)
# Detect ONLY Yang Jian's forehead Ghost Eye (exclude his outstretched left-hand Ghost Eye)
x_min_head = int(kain_hang.width * 0.42)
x_max_head = int(kain_hang.width * 0.72)
eye_pts = np.argwhere(
    (kh_np[:68, x_min_head:x_max_head, 3] > 180)
    & (kh_np[:68, x_min_head:x_max_head, 0] > 190)
    & (kh_np[:68, x_min_head:x_max_head, 1] < 80)
)
if len(eye_pts) > 0:
    ey = 108 + int(eye_pts[:, 0].mean())
    ex = 492 + x_min_head + int(eye_pts[:, 1].mean())
else:
    ex, ey = 594, 142
flare7 = Image.new("RGBA", (960, 540), (0, 0, 0, 0))
fl7 = ImageDraw.Draw(flare7)
fl7.ellipse((ex - 32, ey - 16, ex + 32, ey + 16), fill=(255, 28, 52, 195))
fl7.line([(ex - 88, ey), (ex + 88, ey)], fill=(255, 190, 198, 240), width=3)
fl7.line([(ex, ey - 52), (ex, ey + 52)], fill=(255, 190, 198, 230), width=3)
flare7 = flare7.filter(ImageFilter.GaussianBlur(2))
cg7 = add_cinematic_vignette(Image.alpha_composite(cg7, flare7), (10, 6, 16, 160))
cg7.convert("RGB").save(ASSETS / "cg_hanging_revival.png", optimize=True)
print("Saved gun-free cg_hanging_revival.png")


# --- CG-08: cg_five_sec_plan.png (Unarmed Yang Jian hurling Crimson Coffin-Nail Beam at Starved Ghost!) ---
cg8 = Image.open(SOURCES / "dachang_city_battle_bg_v2_1795676050906.jpg").convert("RGBA").resize((960, 540), Image.Resampling.LANCZOS)

sky_split = Image.new("RGBA", (960, 540), (0, 0, 0, 0))
sd8 = ImageDraw.Draw(sky_split)
sd8.polygon([(430, 0), (960, 0), (960, 540), (310, 540)], fill=(220, 18, 42, 92))
sd8.polygon([(0, 0), (460, 0), (340, 540), (0, 540)], fill=(12, 95, 98, 72))
sky_split = sky_split.filter(ImageFilter.GaussianBlur(24))
cg8 = Image.alpha_composite(cg8, sky_split)

starved_giant = hi_starved.resize((410, int(hi_starved.height * (410 / hi_starved.width))), Image.Resampling.NEAREST)
paste_with_reflection(cg8, starved_giant, 36, 62, refl_alpha=0.25)

kain_hero = kain_clean.resize((int(kain_clean.width * (252 / kain_clean.height)), 252), Image.Resampling.NEAREST)
paste_with_reflection(cg8, kain_hero, 704, 192, refl_alpha=0.25)

beam8 = Image.new("RGBA", (960, 540), (0, 0, 0, 0))
b8d = ImageDraw.Draw(beam8)
sx8, sy8 = 738, 264
tx8, ty8 = 328, 128
b8d.line([(sx8, sy8), (tx8, ty8)], fill=(255, 24, 52, 165), width=28)
b8d.line([(sx8, sy8), (tx8, ty8)], fill=(255, 120, 135, 225), width=11)
b8d.line([(sx8, sy8), (tx8, ty8)], fill=(255, 248, 235, 255), width=4)
b8d.ellipse((tx8 - 64, ty8 - 64, tx8 + 64, ty8 + 64), outline=(255, 218, 95, 235), width=5)
b8d.ellipse((tx8 - 34, ty8 - 34, tx8 + 34, ty8 + 34), fill=(255, 245, 200, 210))
beam8_glow = beam8.filter(ImageFilter.GaussianBlur(6))
cg8 = Image.alpha_composite(cg8, beam8_glow)
cg8 = Image.alpha_composite(cg8, beam8)

nail_proj = hi_coffin_cannon.crop((int(hi_coffin_cannon.width * 0.65), 0, hi_coffin_cannon.width, hi_coffin_cannon.height))
nail_proj = nail_proj.transpose(Image.Transpose.FLIP_LEFT_RIGHT).resize((132, 86), Image.Resampling.NEAREST)
nail_rot = nail_proj.rotate(-19, expand=True, resample=Image.Resampling.BICUBIC)
cg8.alpha_composite(nail_rot, (326, 94))

cg8 = add_cinematic_vignette(cg8, (12, 6, 14, 145))
cg8.convert("RGB").save(ASSETS / "cg_five_sec_plan.png", optimize=True)
print("Saved gun-free cg_five_sec_plan.png")


# ==============================================================================
# 4. BUILD VISUAL QA CONTACT SHEET FOR IMMEDIATE INSPECTION
# ==============================================================================
qa = Image.new("RGB", (1320, 820), (14, 18, 28))
qad = ImageDraw.Draw(qa)

# Row 1: 4 Unarmed Battle Sprites (2x zoomed) + ow_bolt preview
ox = 20
for name in ["char_kain.png", "char_lin.png", "char_rex.png", "char_bolt.png"]:
    sp = Image.open(ASSETS / name).convert("RGBA")
    z = sp.resize((sp.width * 2, sp.height * 2), Image.Resampling.NEAREST)
    card = Image.new("RGBA", (260, 320), (26, 32, 46, 255))
    card.alpha_composite(z, ((260 - z.width) // 2, 310 - z.height))
    qa.paste(card.convert("RGB"), (ox, 20))
    qad.text((ox + 8, 24), f"{name} {sp.size}", fill=(255, 238, 150))
    ox += 276

# ow_bolt scaled preview on far right of row 1
ow_prev = ow_bolt.resize((180, 264), Image.Resampling.NEAREST)
card_ow = Image.new("RGBA", (196, 320), (26, 32, 46, 255))
card_ow.alpha_composite(ow_prev, (8, 42))
qa.paste(card_ow.convert("RGB"), (1120, 20))
qad.text((1128, 24), "ow_bolt.png 3x4", fill=(255, 238, 150))

# Row 2 & 3: All 5 Re-baked Gun-Free CGs
cgs = [
    "cg_furen_mall.png",
    "cg_ghost_bus.png",
    "cg_xiaoqiang_club.png",
    "cg_hanging_revival.png",
    "cg_five_sec_plan.png",
]
for idx, cname in enumerate(cgs):
    th = Image.open(ASSETS / cname).resize((416, 234), Image.Resampling.LANCZOS)
    cx = 20 + (idx % 3) * 432
    cy = 356 + (idx // 3) * 238
    qa.paste(th, (cx, cy))
    qad.text((cx + 6, cy + 4), cname, fill=(255, 240, 160))

qa_path = SCRATCH / "unarmed_qa_sheet.png"
qa.save(qa_path)
print("Saved QA sheet:", qa_path)
