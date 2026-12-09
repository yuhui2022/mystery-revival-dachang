from pathlib import Path
import numpy as np
from PIL import Image, ImageDraw, ImageEnhance, ImageFilter

BRAIN = Path(r"C:\Users\20969\.gemini\antigravity\brain\54f151d9-d733-4961-800c-133354df081a")
ASSETS = Path(r"d:\Antigravity\iron-horizon\assets")
SCRATCH = BRAIN / "scratch"
SCRATCH.mkdir(parents=True, exist_ok=True)


def remove_chroma_green(im: Image.Image) -> Image.Image:
    rgba = im.convert("RGBA")
    arr = np.array(rgba, dtype=np.int32)
    r, g, b, a = arr[..., 0], arr[..., 1], arr[..., 2], arr[..., 3]

    # Detect chroma-key green AND solid black border divider pixels near edges
    is_green = (g > 135) & (g > r + 42) & (g > b + 42)
    arr[is_green, 3] = 0

    # De-spill any subtle green fringe on semi-edge pixels
    fringe = (arr[..., 3] > 0) & (g > r + 18) & (g > b + 18)
    max_rb = np.maximum(r, b)
    arr[fringe, 1] = (g[fringe] + max_rb[fringe]) // 2

    out = Image.fromarray(np.clip(arr, 0, 255).astype(np.uint8))
    bbox = out.getbbox()
    if bbox:
        out = out.crop(bbox)
    return out


# 1. Extract 3 New Bosses + Wang Shanshan Portrait from boss_portrait_sheet_2x2_v2_1796538050256.jpg
sheet = Image.open(BRAIN / "boss_portrait_sheet_2x2_v2_1796538050256.jpg").convert("RGB")
sw, sh = sheet.size
s_arr = np.array(sheet)
# Locate divider black lines near center
mid_x = (sw // 2 - 20) + int(np.argmin(s_arr[:, sw // 2 - 20 : sw // 2 + 20, :].mean(axis=(0, 2))))
mid_y = (sh // 2 - 20) + int(np.argmin(s_arr[sh // 2 - 20 : sh // 2 + 20, :, :].mean(axis=(1, 2))))
print(f"Boss sheet {sw}x{sh}, split=({mid_x}, {mid_y})")

quads = [
    ("enemy_headless_fiend.png", (8, 8, mid_x - 8, mid_y - 8), 154),
    ("enemy_wang_xiaoqiang.png", (mid_x + 8, 8, sw - 8, mid_y - 8), 148),
    ("enemy_zhao_kaiming.png", (8, mid_y + 8, mid_x - 8, sh - 8), 166),
    ("portrait_shanshan.png", (mid_x + 8, mid_y + 8, sw - 8, sh - 8), 164),
]

for fname, box, target_h in quads:
    q = sheet.crop(box)
    cleaned = remove_chroma_green(q)
    scale = target_h / cleaned.height
    nw = max(1, int(round(cleaned.width * scale)))
    resized = cleaned.resize((nw, target_h), Image.Resampling.NEAREST)
    resized.save(ASSETS / fname, optimize=True)
    print(f"Saved {fname}: {resized.size}")

# 2. Build Haunted Mansion Battle Backdrop (960x380)
mansion_raw = Image.open(BRAIN / "bg_mansion_v2_1796538077234.jpg").convert("RGB")
mw, mh = mansion_raw.size
# Crop slightly from very top sky so the flagstone courtyard occupies a generous lower band in 960x380
mansion_crop = mansion_raw.crop((0, int(mh * 0.08), mw, mh)).resize((960, 380), Image.Resampling.LANCZOS)
mansion_crop.save(ASSETS / "bg_mansion.png", optimize=True)
print("Saved bg_mansion.png:", mansion_crop.size)


# Helper: load high-res neural sprites directly from source sheets for crisp large CG compositing!
veh_sheet = Image.open(BRAIN / "arcade_vehicles_weapons_sheet_1796455587585.jpg").convert("RGB")
hero_sheet = Image.open(BRAIN / "battle_sprite_sheet_1796377548726.jpg").convert("RGB")
mon_sheet = Image.open(BRAIN / "dark_supernatural_rpg_monster_spritesheet_1796377712779.jpg").convert("RGB")
mir_sheet = Image.open(BRAIN / "hd2d_sprite_portrait_sheet_1796455683715.jpg").convert("RGB")

hi_bus = remove_chroma_green(veh_sheet.crop((20, 305, 1004, 608)))
hi_coffin_cannon = remove_chroma_green(veh_sheet.crop((265, 835, 610, 1015)))
hi_kain = remove_chroma_green(hero_sheet.crop((10, 10, 500, 500)))
hi_rex = remove_chroma_green(hero_sheet.crop((10, 520, 500, 1014)))
hi_starved = remove_chroma_green(mon_sheet.crop((512, 10, 1014, 505)))
hi_headless = remove_chroma_green(mon_sheet.crop((10, 512, 500, 1014)))
hi_mirror = remove_chroma_green(mir_sheet.crop((10, 10, 500, 500)))
hi_xiaoqiang = remove_chroma_green(sheet.crop((mid_x + 8, 8, sw - 8, mid_y - 8)))


def add_cinematic_vignette(base: Image.Image, tint_rgba=(8, 12, 20, 145)) -> Image.Image:
    w, h = base.size
    vig = Image.new("RGBA", (w, h), (0, 0, 0, 0))
    vy, vx = np.ogrid[:h, :w]
    nx = (vx - w * 0.5) / (w * 0.5)
    ny = (vy - h * 0.5) / (h * 0.5)
    dist = np.clip((nx * nx * 0.85 + ny * ny * 1.15 - 0.32) / 0.95, 0.0, 1.0)
    va = np.zeros((h, w, 4), dtype=np.uint8)
    va[..., 0] = tint_rgba[0]
    va[..., 1] = tint_rgba[1]
    va[..., 2] = tint_rgba[2]
    va[..., 3] = (dist * tint_rgba[3]).astype(np.uint8)
    vig = Image.fromarray(va)
    return Image.alpha_composite(base.convert("RGBA"), vig)


def paste_with_reflection(canvas: Image.Image, sprite: Image.Image, x: int, y: int, refl_alpha=0.25):
    # Wet floor reflection
    refl = sprite.transpose(Image.Transpose.FLIP_TOP_BOTTOM).resize(
        (sprite.width, max(12, int(sprite.height * 0.38))), Image.Resampling.BILINEAR
    ).filter(ImageFilter.GaussianBlur(2.2))
    ra = np.array(refl, dtype=np.float32)
    fade = np.linspace(refl_alpha, 0.0, ra.shape[0])[:, None]
    ra[..., 3] *= fade
    refl_im = Image.fromarray(np.clip(ra, 0, 255).astype(np.uint8))
    canvas.alpha_composite(refl_im, (x, y + sprite.height - 6))
    # Contact shadow
    shd = Image.new("RGBA", (int(sprite.width * 0.92), 26), (0, 0, 0, 0))
    sd = ImageDraw.Draw(shd)
    sd.ellipse((0, 2, shd.width - 1, 24), fill=(4, 6, 12, 165))
    shd = shd.filter(ImageFilter.GaussianBlur(5))
    canvas.alpha_composite(shd, (x + int(sprite.width * 0.04), y + sprite.height - 15))
    canvas.alpha_composite(sprite, (x, y))


# ==============================================================================
# CG 5: cg_ghost_bus.png — 灵异公交·4444号冲破青黑阴霾
# ==============================================================================
bg_hwy = Image.open(BRAIN / "dachang_city_battle_bg_1795676028104.jpg").convert("RGBA").resize((960, 540), Image.Resampling.LANCZOS)
# Enhance moody cyan-black contrast
bg_hwy = ImageEnhance.Contrast(bg_hwy).enhance(1.15)
bus_scaled = hi_bus.resize((520, int(hi_bus.height * (520 / hi_bus.width))), Image.Resampling.LANCZOS)

# Stamp glowing 4444 LED onto the red destination board of the high-res bus
bd = ImageDraw.Draw(bus_scaled)
# Volumetric red-amber headlight beams cutting across the wet highway!
beam_layer = Image.new("RGBA", (960, 540), (0, 0, 0, 0))
bdraw = ImageDraw.Draw(beam_layer)
bx, by = 365, 228
bdraw.polygon([(bx + 26, by + 118), (0, 345), (0, 515), (bx + 42, by + 140)], fill=(255, 210, 130, 82))
bdraw.polygon([(bx + 26, by + 122), (40, 385), (40, 468), (bx + 38, by + 136)], fill=(255, 242, 185, 95))
# Red 4444 destination halo
bdraw.ellipse((bx + 18, by + 8, bx + 115, by + 58), fill=(255, 32, 48, 95))
beam_layer = beam_layer.filter(ImageFilter.GaussianBlur(10))

paste_with_reflection(bg_hwy, bus_scaled, bx, by, refl_alpha=0.30)
bg_hwy = Image.alpha_composite(bg_hwy, beam_layer)

# Foreground Yang Jian silhouette on left sidewalk watching the Ghost Bus arrive
kain_fg = hi_kain.transpose(Image.Transpose.FLIP_LEFT_RIGHT)
kain_fg = kain_fg.resize((205, int(kain_fg.height * (205 / kain_fg.width))), Image.Resampling.LANCZOS)
# Darken foreground silhouette slightly for dramatic depth-of-field rim lighting
ka = np.array(kain_fg, dtype=np.float32)
ka[..., :3] *= 0.68
kain_sil = Image.fromarray(np.clip(ka, 0, 255).astype(np.uint8))
paste_with_reflection(bg_hwy, kain_sil, 68, 266, refl_alpha=0.22)

# Add drifting cyan mist veil at bottom
mist = Image.new("RGBA", (960, 540), (0, 0, 0, 0))
md = ImageDraw.Draw(mist)
md.ellipse((-120, 350, 580, 560), fill=(36, 165, 160, 42))
md.ellipse((420, 360, 1080, 570), fill=(26, 135, 145, 48))
mist = mist.filter(ImageFilter.GaussianBlur(22))
bg_hwy = add_cinematic_vignette(Image.alpha_composite(bg_hwy, mist), (6, 12, 18, 150))
bg_hwy.convert("RGB").save(ASSETS / "cg_ghost_bus.png", optimize=True)
print("Saved cg_ghost_bus.png")


# ==============================================================================
# CG 6: cg_xiaoqiang_club.png — 小强俱乐部·不死王小强激战
# ==============================================================================
bg_club = Image.open(BRAIN / "bunker_b07_battle_bg_1795599015694.jpg").convert("RGB").resize((960, 540), Image.Resampling.LANCZOS)
# Color-grade industrial hall into dark crimson-gold luxury underground club lighting
ca = np.array(bg_club, dtype=np.float32)
ca[..., 0] = np.clip(ca[..., 0] * 1.18 + 14, 0, 255)
ca[..., 1] = np.clip(ca[..., 1] * 0.78, 0, 255)
ca[..., 2] = np.clip(ca[..., 2] * 0.88 + 8, 0, 255)
cg6 = Image.fromarray(ca.astype(np.uint8)).convert("RGBA")
# Mask out industrial 'B-07' stencil on far right door (x=820..905, y=245..320) with dark gold club trim
c6_patch = ImageDraw.Draw(cg6)
c6_patch.rectangle((824, 248, 902, 316), fill=(42, 30, 34, 255), outline=(168, 126, 52, 220), width=2)

fx6 = Image.new("RGBA", (960, 540), (0, 0, 0, 0))
f6d = ImageDraw.Draw(fx6)
# Necrotic emerald-crimson aura behind Undying Wang Xiaoqiang
f6d.ellipse((120, 120, 460, 470), fill=(40, 215, 135, 65))
f6d.ellipse((165, 165, 420, 445), fill=(225, 32, 58, 72))
# Golden Gatling muzzle blast & tracer beams from Zhang Wei on the right!
f6d.ellipse((505, 250, 680, 395), fill=(255, 214, 72, 110))
fx6 = fx6.filter(ImageFilter.GaussianBlur(18))
cg6 = Image.alpha_composite(cg6, fx6)

xq_big = hi_xiaoqiang.resize((265, int(hi_xiaoqiang.height * (265 / hi_xiaoqiang.width))), Image.Resampling.NEAREST)
kain_mid = hi_kain.resize((235, int(hi_kain.height * (235 / hi_kain.width))), Image.Resampling.NEAREST)
rex_big = hi_rex.transpose(Image.Transpose.FLIP_LEFT_RIGHT).resize(
    (255, int(hi_rex.height * (255 / hi_rex.width))), Image.Resampling.NEAREST
)

paste_with_reflection(cg6, xq_big, 152, 168, refl_alpha=0.26)
paste_with_reflection(cg6, kain_mid, 675, 170, refl_alpha=0.22)
paste_with_reflection(cg6, rex_big, 520, 206, refl_alpha=0.28)

# Crisp golden tracer streaks & sparks
sparks6 = Image.new("RGBA", (960, 540), (0, 0, 0, 0))
s6d = ImageDraw.Draw(sparks6)
for sy_off, tx_off in [(-14, 18), (0, -8), (12, 26), (-6, 40), (20, 4)]:
    s6d.line([(536, 336 + sy_off // 2), (310 + tx_off, 285 + sy_off)], fill=(255, 236, 120, 225), width=3)
    s6d.line([(536, 336 + sy_off // 2), (310 + tx_off, 285 + sy_off)], fill=(255, 255, 220, 255), width=1)
cg6 = add_cinematic_vignette(Image.alpha_composite(cg6, sparks6), (14, 8, 16, 155))
cg6.convert("RGB").save(ASSETS / "cg_xiaoqiang_club.png", optimize=True)
print("Saved cg_xiaoqiang_club.png")


# ==============================================================================
# CG 7: cg_hanging_revival.png — 民国古宅铜镜前·鬼绳上吊头七复活
# ==============================================================================
cg7 = Image.open(BRAIN / "bg_mansion_1796538047838.jpg").convert("RGBA").resize((960, 540), Image.Resampling.LANCZOS)
# Deepen night shadows for dramatic mirror & crimson Ghost-Eye contrast
cg7 = ImageEnhance.Brightness(cg7).enhance(0.82)

aura7 = Image.new("RGBA", (960, 540), (0, 0, 0, 0))
a7d = ImageDraw.Draw(aura7)
# Cyan spectral light from the Antique Bronze Ghost Mirror on left-center
a7d.ellipse((175, 130, 465, 470), fill=(52, 230, 215, 92))
# Clashing Crimson Ghost-Domain pillar around suspended Yang Jian on right-center!
a7d.polygon([(520, 0), (650, 0), (710, 500), (460, 500)], fill=(235, 24, 48, 96))
a7d.ellipse((490, 95, 690, 390), fill=(255, 38, 64, 105))
aura7 = aura7.filter(ImageFilter.GaussianBlur(20))
cg7 = Image.alpha_composite(cg7, aura7)

# Draw the cursed hemp Ghost Rope descending from top rafters!
rope_layer = Image.new("RGBA", (960, 540), (0, 0, 0, 0))
rd7 = ImageDraw.Draw(rope_layer)
rd7.line([(586, 0), (586, 156)], fill=(42, 28, 18, 255), width=7)
rd7.line([(585, 0), (585, 156)], fill=(158, 124, 78, 255), width=3)
cg7 = Image.alpha_composite(cg7, rope_layer)

# Ornate Bronze Ghost Mirror on the courtyard steps
mirror_big = hi_mirror.resize((250, int(hi_mirror.height * (250 / hi_mirror.width))), Image.Resampling.NEAREST)
paste_with_reflection(cg7, mirror_big, 210, 178, refl_alpha=0.30)

# Pitch-black Headless Shadow rising beneath Yang Jian's feet to merge with his body!
shadow_sub = hi_headless.transpose(Image.Transpose.FLIP_LEFT_RIGHT).resize(
    (225, int(hi_headless.height * (225 / hi_headless.width))), Image.Resampling.NEAREST
)
sa = np.array(shadow_sub, dtype=np.float32)
sa[..., :3] *= 0.35
sa[..., 0] = np.clip(sa[..., 0] + 38, 0, 255)
sa[..., 3] *= 0.82
cg7.alpha_composite(Image.fromarray(sa.astype(np.uint8)), (535, 182))

# Suspended Yang Jian awakening in crimson resurrection!
kain_hang = hi_kain.resize((255, int(hi_kain.height * (255 / hi_kain.width))), Image.Resampling.NEAREST)
# Mask out pistol in left hand (x=0..62, y=42..92 of kain_hang) so he hangs naturally in awakening!
kh_arr = np.array(kain_hang)
kh_arr[38:96, 0:64, 3] = 0
kain_hang = Image.fromarray(kh_arr)
cg7.alpha_composite(kain_hang, (462, 108))

# Blazing Third Ghost Eye flare directly on Yang Jian's detected forehead Ghost Eye!
kh_np = np.array(kain_hang)
eye_pts = np.argwhere((kh_np[:90, :, 3] > 180) & (kh_np[:90, :, 0] > 190) & (kh_np[:90, :, 1] < 80))
if len(eye_pts) > 0:
    ey = 108 + int(eye_pts[:, 0].mean())
    ex = 462 + int(eye_pts[:, 1].mean())
else:
    ex, ey = 568, 146
flare7 = Image.new("RGBA", (960, 540), (0, 0, 0, 0))
fl7 = ImageDraw.Draw(flare7)
fl7.ellipse((ex - 32, ey - 16, ex + 32, ey + 16), fill=(255, 28, 52, 195))
fl7.line([(ex - 88, ey), (ex + 88, ey)], fill=(255, 190, 198, 240), width=3)
fl7.line([(ex, ey - 52), (ex, ey + 52)], fill=(255, 190, 198, 230), width=3)
flare7 = flare7.filter(ImageFilter.GaussianBlur(2))
cg7 = add_cinematic_vignette(Image.alpha_composite(cg7, flare7), (10, 6, 16, 160))
cg7.convert("RGB").save(ASSETS / "cg_hanging_revival.png", optimize=True)
print("Saved cg_hanging_revival.png")


# ==============================================================================
# CG 8: cg_five_sec_plan.png — 五秒计划·千米棺材钉贯颅终局
# ==============================================================================
cg8 = Image.open(BRAIN / "dachang_city_battle_bg_v2_1795676050906.jpg").convert("RGBA").resize((960, 540), Image.Resampling.LANCZOS)

# Split the sky: Left cyan-black Starved Ghost abyss vs Right blazing Five-Layer Crimson Ghost Domain!
sky_split = Image.new("RGBA", (960, 540), (0, 0, 0, 0))
sd8 = ImageDraw.Draw(sky_split)
sd8.polygon([(430, 0), (960, 0), (960, 540), (310, 540)], fill=(220, 18, 42, 92))
sd8.polygon([(0, 0), (460, 0), (340, 540), (0, 540)], fill=(12, 95, 98, 72))
sky_split = sky_split.filter(ImageFilter.GaussianBlur(24))
cg8 = Image.alpha_composite(cg8, sky_split)

# Colossal S-Class Starved Ghost towering on the left!
starved_giant = hi_starved.resize((410, int(hi_starved.height * (410 / hi_starved.width))), Image.Resampling.NEAREST)
paste_with_reflection(cg8, starved_giant, 36, 62, refl_alpha=0.25)

# Yang Jian on the right overpass unleashing Operation Five Seconds!
kain_hero = hi_kain.resize((250, int(hi_kain.height * (250 / hi_kain.width))), Image.Resampling.NEAREST)
paste_with_reflection(cg8, kain_hero, 678, 192, refl_alpha=0.25)

# Supersonic Crimson Laser Corridor + Rusted Coffin Nail piercing straight toward Starved Ghost's brow!
beam8 = Image.new("RGBA", (960, 540), (0, 0, 0, 0))
b8d = ImageDraw.Draw(beam8)
sx8, sy8 = 740, 268
tx8, ty8 = 328, 128
b8d.line([(sx8, sy8), (tx8, ty8)], fill=(255, 24, 52, 165), width=28)
b8d.line([(sx8, sy8), (tx8, ty8)], fill=(255, 120, 135, 225), width=11)
b8d.line([(sx8, sy8), (tx8, ty8)], fill=(255, 248, 235, 255), width=4)
# Impact shockwave rings at Starved Ghost's forehead!
b8d.ellipse((tx8 - 64, ty8 - 64, tx8 + 64, ty8 + 64), outline=(255, 218, 95, 235), width=5)
b8d.ellipse((tx8 - 34, ty8 - 34, tx8 + 34, ty8 + 34), fill=(255, 245, 200, 210))
beam8_glow = beam8.filter(ImageFilter.GaussianBlur(6))
cg8 = Image.alpha_composite(cg8, beam8_glow)
cg8 = Image.alpha_composite(cg8, beam8)

# Composite ONLY the pure blood-rusted Coffin Nail spike tip rotated along the trajectory!
nail_proj = hi_coffin_cannon.crop((int(hi_coffin_cannon.width * 0.65), 0, hi_coffin_cannon.width, hi_coffin_cannon.height))
nail_proj = nail_proj.transpose(Image.Transpose.FLIP_LEFT_RIGHT).resize((132, 86), Image.Resampling.NEAREST)
nail_rot = nail_proj.rotate(-19, expand=True, resample=Image.Resampling.BICUBIC)
cg8.alpha_composite(nail_rot, (326, 94))

cg8 = add_cinematic_vignette(cg8, (12, 6, 14, 145))
cg8.convert("RGB").save(ASSETS / "cg_five_sec_plan.png", optimize=True)
print("Saved cg_five_sec_plan.png")


# Build a visual QA contact sheet of all 8 CGs + 3 New Bosses + Shanshan Portrait + Mansion BG!
preview = Image.new("RGB", (1280, 920), (14, 16, 24))
cg_names = [
    "cg_ghost_eye.png",
    "cg_skin_paper.png",
    "cg_furen_mall.png",
    "cg_huanggang_coffin.png",
    "cg_ghost_bus.png",
    "cg_xiaoqiang_club.png",
    "cg_hanging_revival.png",
    "cg_five_sec_plan.png",
]
for idx, cname in enumerate(cg_names):
    thumb = Image.open(ASSETS / cname).resize((304, 171), Image.Resampling.LANCZOS)
    col = idx % 4
    row = idx // 4
    preview.paste(thumb, (12 + col * 316, 12 + row * 186))

# Row 3: 3 new bosses + portrait + bg_mansion
for idx, sname in enumerate(["enemy_headless_fiend.png", "enemy_wang_xiaoqiang.png", "enemy_zhao_kaiming.png", "portrait_shanshan.png"]):
    sp = Image.open(ASSETS / sname).convert("RGBA")
    card = Image.new("RGBA", (180, 190), (26, 32, 44, 255))
    card.alpha_composite(sp, ((180 - sp.width) // 2, (190 - sp.height) // 2))
    preview.paste(card.convert("RGB"), (16 + idx * 196, 400))

m_thumb = Image.open(ASSETS / "bg_mansion.png").resize((440, 174), Image.Resampling.LANCZOS)
preview.paste(m_thumb, (812, 408))
preview.save(SCRATCH / "cg_and_boss_preview.png")
print("Saved preview:", SCRATCH / "cg_and_boss_preview.png")
