import os
from PIL import Image, ImageDraw
from build_assets import BRAIN_DIR, KAIN_SRC, OUT_DIR, extract_chroma_green, finalize_pixel_sprite, grad_poly

DACHANG_BG_SRC = os.path.join(BRAIN_DIR, "dachang_city_battle_bg_v3_1795676078493.jpg")
BUNKER_BG_SRC = os.path.join(BRAIN_DIR, "bunker_b07_battle_bg_1795599015694.jpg")


def build_dachang_backgrounds():
    # 1. Dachang City 青黑色阴霾 Street Backdrop (960x380)
    im = Image.open(DACHANG_BG_SRC).convert("RGB")
    target_w, target_h = 960, 380
    src_ratio = im.width / im.height
    dst_ratio = target_w / target_h
    if src_ratio > dst_ratio:
        new_w = int(im.height * dst_ratio)
        left = (im.width - new_w) // 2
        im = im.crop((left, 0, left + new_w, im.height))
    else:
        new_h = int(im.width / dst_ratio)
        top = int((im.height - new_h) * 0.48)
        im = im.crop((0, top, im.width, top + new_h))
    im.resize((target_w, target_h), Image.Resampling.NEAREST).save(os.path.join(OUT_DIR, "bg_desert.png"))

    # 2. Dachang No.7 High School Knocking-Ghost Domain Backdrop (tinted eerie crimson-dark from indoor corridor)
    bk = Image.open(BUNKER_BG_SRC).convert("RGB")
    new_h = int(bk.width / dst_ratio)
    top = int((bk.height - new_h) * 0.42)
    bk = bk.crop((0, top, bk.width, top + new_h)).resize((target_w, target_h), Image.Resampling.NEAREST)
    px = bk.load()
    for y in range(target_h):
        for x in range(target_w):
            r, g, b = px[x, y]
            # Shift cyan industrial lights into eerie knocking-ghost dark crimson &青黑!
            nr = min(255, int(r * 0.95 + b * 0.28))
            ng = min(255, int(g * 0.72))
            nb = min(255, int(b * 0.78))
            px[x, y] = (nr, ng, nb)
    bk.save(os.path.join(OUT_DIR, "bg_bunker.png"))


def build_yang_jian_sprite():
    """Transforms the high-detail hunter sprite into 鬼眼杨间:
    - Jet-black hair, glowing crimson vertical Ghost Eye on forehead,
    - Dark charcoal-crimson investigator trench coat,
    - 24K Pure Gold heavy pistol aimed left,
    - Cracked blood-red ancient spear (发裂长枪) slung across his back!
    """
    extract_chroma_green(KAIN_SRC, 108, "_tmp_kain.png")
    base = Image.open(os.path.join(OUT_DIR, "_tmp_kain.png")).convert("RGBA")
    w, h = base.size
    canvas = Image.new("RGBA", (w + 18, h + 10), (0, 0, 0, 0))
    d = ImageDraw.Draw(canvas)

    # Draw Cracked Crimson Spear (发裂红缨长枪) diagonally behind Yang Jian's back!
    d.line([36, 92, w + 12, 8], fill=(24, 14, 18, 255), width=5)
    d.line([36, 92, w + 12, 8], fill=(178, 32, 38, 255), width=3)
    d.line([37, 90, w + 11, 8], fill=(245, 92, 86, 255), width=1)
    # Spearhead gleaming at upper-right
    d.polygon([(w + 4, 16), (w + 16, 2), (w + 10, 20)], fill=(235, 62, 58, 255))
    d.line([w + 6, 15, w + 15, 3], fill=(255, 210, 190, 255))

    px = base.load()
    for y in range(h):
        for x in range(w):
            r, g, b, a = px[x, y]
            if a == 0:
                continue
            # 1. Cyan visor / laser -> Blood-red Ghost Eye (鬼眼) & crimson laser!
            if b > 150 and g > 140 and r < 110:
                px[x, y] = (255, 42, 52, a)
            # 2. Steel revolver (x < w * 0.36) -> 24K Pure Gold Pistol!
            elif x < int(w * 0.36) and 22 < y < 52 and abs(r - b) < 40 and r > 70:
                lum = (r + g + b) // 3
                px[x, y] = (min(255, int(lum * 1.35)), min(255, int(lum * 1.08)), int(lum * 0.42), a)
            # 3. Brown spiky hair (y < 32) -> Jet-black hair with cool dark slate sheen!
            elif y < 32 and r > b + 24 and g < r:
                lum = int((r * 0.35 + g * 0.35 + b * 0.3) * 0.55)
                px[x, y] = (lum, lum + 4, min(255, lum + 14), a)
            # 4. Blue duster coat -> Dark charcoal-black coat with subtle crimson shadow!
            elif b > r + 18 and y >= 28:
                lum = (r + g + b) // 3
                px[x, y] = (int(lum * 0.62) + 12, int(lum * 0.52), int(lum * 0.68), a)

    canvas.alpha_composite(base, (4, 6))
    # Paint glowing vertical Forehead Ghost Eye (额头鬼眼)!
    dc = ImageDraw.Draw(canvas)
    dc.ellipse([59, 23, 64, 30], fill=(255, 28, 38, 255))
    dc.line([61, 24, 61, 29], fill=(255, 238, 150, 255))
    canvas.save(os.path.join(OUT_DIR, "char_kain.png"))
    os.remove(os.path.join(OUT_DIR, "_tmp_kain.png"))


def build_wang_xiaoming_and_zhang_wei():
    # 1. 王小明教授 (char_lin.png: Crisp white lab coat, black hair, glasses, golden analyzer gun)
    im = Image.new("RGBA", (88, 98), (0, 0, 0, 0))
    d = ImageDraw.Draw(im)
    # Dark slacks & dress shoes
    grad_poly(im, [(34, 60), (44, 60), (41, 88), (31, 88)], (56, 62, 78), (28, 32, 42))
    grad_poly(im, [(45, 60), (54, 60), (58, 88), (48, 88)], (48, 54, 68), (24, 28, 38))
    d.rectangle([26, 87, 41, 93], fill=(32, 32, 40, 255))
    d.rectangle([47, 87, 60, 93], fill=(32, 32, 40, 255))
    # Long Headquarters White Lab Coat fluttering right!
    grad_poly(im, [(29, 32), (54, 32), (66, 76), (27, 74)], (242, 246, 255), (176, 188, 212), (255, 255, 255))
    # Dark turtleneck & gold ID badge
    d.polygon([(34, 33), (44, 33), (41, 52), (35, 52)], fill=(34, 40, 54, 255))
    d.rectangle([44, 40, 49, 44], fill=(242, 198, 72, 255))
    # Calm intellectual head, neat black hair & silver glasses
    grad_poly(im, [(31, 9), (52, 9), (54, 22), (31, 22)], (52, 58, 74), (22, 24, 34))
    grad_poly(im, [(31, 16), (47, 16), (47, 31), (33, 31)], (245, 208, 182), (216, 174, 146))
    # Glasses glint!
    d.rectangle([31, 20, 40, 24], fill=(196, 238, 255, 255))
    d.line([31, 20, 45, 20], fill=(72, 84, 106, 255))
    # Golden Paranormal Disrupter Device held left
    grad_poly(im, [(8, 36), (30, 36), (30, 44), (8, 44)], (248, 208, 88), (158, 114, 34), (255, 242, 168))
    d.rectangle([6, 38, 11, 42], fill=(98, 242, 255, 255))
    d.line([38, 41, 24, 41], fill=(238, 242, 252, 255), width=5)
    finalize_pixel_sprite(im, 96, 106, weather=True).save(os.path.join(OUT_DIR, "char_lin.png"))

    # 2. 张伟 "伟爷" (char_rex.png: 24K Pure Gold Armor + Shades + Giant 24K Gold Gatling Gun!)
    rx = Image.new("RGBA", (94, 102), (0, 0, 0, 0))
    dr = ImageDraw.Draw(rx)
    grad_poly(rx, [(48, 62), (60, 62), (66, 88), (54, 88)], (218, 164, 52), (124, 84, 24))
    grad_poly(rx, [(30, 62), (43, 62), (38, 88), (25, 88)], (245, 196, 72), (146, 98, 28), (255, 236, 148))
    dr.rectangle([20, 87, 38, 95], fill=(184, 134, 42, 255))
    dr.rectangle([52, 87, 68, 95], fill=(158, 112, 34, 255))
    # Gleaming 24K Gold Chest Armor + Red Cape/Scarf
    grad_poly(rx, [(48, 32), (76, 36), (72, 56), (48, 48)], (218, 48, 46), (128, 22, 26))
    grad_poly(rx, [(29, 32), (56, 32), (58, 62), (28, 62)], (252, 212, 86), (156, 108, 32), (255, 246, 178))
    # Spiky hair + Cool dark sunglasses + cocky grin
    grad_poly(rx, [(31, 8), (53, 10), (54, 21), (31, 20)], (78, 52, 36), (36, 24, 18))
    grad_poly(rx, [(32, 17), (49, 17), (49, 31), (34, 31)], (245, 198, 164), (212, 158, 124))
    dr.rectangle([31, 20, 43, 24], fill=(22, 22, 32, 255))
    dr.line([33, 21, 38, 21], fill=(255, 232, 128, 255))
    # Massive 24K Pure Gold Multi-Barrel Gatling Gun!
    grad_poly(rx, [(4, 42), (38, 40), (38, 54), (4, 52)], (255, 218, 92), (162, 112, 32), (255, 248, 188))
    for by in (43, 47, 51):
        dr.line([4, by, 28, by], fill=(255, 242, 156, 255), width=2)
    dr.rectangle([12, 41, 15, 53], fill=(92, 62, 24, 255))
    finalize_pixel_sprite(rx, 98, 110, weather=True).save(os.path.join(OUT_DIR, "char_rex.png"))

    # 3. 鬼梦恶犬 (char_bolt.png: Pitch-black nightmare hound w/ crimson shadow flames & glowing red eye!)
    dg = Image.new("RGBA", (90, 66), (0, 0, 0, 0))
    dd = ImageDraw.Draw(dg)
    # Shadowy nightmare wisps rising from back
    for wx, wy in [(38, 18), (50, 15), (62, 19), (72, 22)]:
        dd.polygon([(wx, 28), (wx + 5, wy), (wx + 10, 29)], fill=(148, 24, 38, 255))
    grad_poly(dg, [(64, 30), (84, 20), (86, 27), (67, 37)], (58, 52, 68), (22, 20, 30))
    grad_poly(dg, [(54, 38), (66, 38), (72, 58), (63, 58)], (52, 48, 64), (20, 18, 28))
    grad_poly(dg, [(20, 39), (31, 39), (23, 58), (14, 58)], (64, 58, 78), (24, 22, 34))
    grad_poly(dg, [(32, 39), (42, 39), (38, 58), (29, 58)], (52, 48, 64), (20, 18, 28))
    # Sleek Muscular Pitch-Black Hound Body + Yang Xiao's Crimson/Gold Collar
    grad_poly(dg, [(22, 26), (68, 27), (64, 43), (24, 43)], (68, 62, 84), (22, 20, 32), (112, 104, 136))
    grad_poly(dg, [(20, 25), (32, 26), (30, 36), (19, 34)], (196, 42, 42), (108, 20, 24), (242, 188, 78))
    # Fierce Wolf-Hound Head, Jagged Ears & Glowing Blood-Red Eyes
    grad_poly(dg, [(19, 6), (25, 18), (16, 18)], (64, 58, 78), (24, 22, 34))
    grad_poly(dg, [(26, 5), (33, 18), (23, 18)], (78, 72, 96), (28, 24, 38))
    grad_poly(dg, [(6, 21), (18, 16), (32, 16), (32, 30), (9, 30)], (74, 68, 92), (24, 22, 34), (124, 116, 148))
    dd.line([8, 27, 17, 27], fill=(250, 245, 255, 255))
    dd.rectangle([15, 19, 21, 22], fill=(255, 36, 46, 255))
    dd.point((17, 20), fill=(255, 228, 132, 255))
    finalize_pixel_sprite(dg, 98, 74, weather=True).save(os.path.join(OUT_DIR, "char_bolt.png"))


def build_mystery_vehicles():
    # 1. 刑警1号·黄金特勤战车 (tank_hull.png: 24K Gold & Obsidian Paranormal Armored Tank!)
    wolf = Image.open(os.path.join(OUT_DIR, "tank_hull.png")).convert("RGBA")
    px = wolf.load()
    for y in range(wolf.height):
        for x in range(wolf.width):
            r, g, b, a = px[x, y]
            if a == 0:
                continue
            # Convert blue armor into gleaming 24K Gold & Dark Obsidian trim!
            if b > r + 18 and b > g:
                lum = b
                px[x, y] = (min(255, int(lum * 1.18)), min(255, int(lum * 0.92)), int(lum * 0.34), a)
            elif b > 200 and g > 200 and r < 120:
                # Cyan optic -> Crimson Ghost-Eye Sensor!
                px[x, y] = (255, 42, 52, a)
    wolf.save(os.path.join(OUT_DIR, "tank_hull.png"))

    # 2. 灵异公交车·4444号 (tank_hull_bison.png: Bespoke Haunted Bus Silhouette facing LEFT!)
    bus = Image.new("RGBA", (186, 110), (0, 0, 0, 0))
    db = ImageDraw.Draw(bus)
    # Vintage Haunted Bus Body (Eerie dark青灰-green + Gold reinforcement plates)
    grad_poly(bus, [(10, 20), (174, 20), (176, 86), (8, 86)], (76, 108, 104), (28, 42, 46), (138, 178, 172))
    # Gold containment armor belt along lower hull
    grad_poly(bus, [(8, 62), (176, 62), (176, 84), (8, 84)], (224, 176, 68), (118, 84, 28), (255, 226, 132))
    # Glowing Blood-Red [4444] Route Sign on Front Forehead!
    db.rectangle([10, 23, 34, 33], fill=(18, 14, 20, 255))
    for rx in (13, 18, 23, 28):
        db.rectangle([rx, 25, rx + 3, 31], fill=(255, 42, 48, 255))
    # Eerie Dark Passenger Windows with Faint Ghostly Silhouettes!
    for wx in (14, 42, 72, 102, 132):
        w_end = wx + (22 if wx > 14 else 20)
        db.rectangle([wx, 36, w_end, 56], fill=(18, 24, 34, 255))
        db.rectangle([wx + 1, 37, w_end - 1, 55], fill=(38, 56, 66, 255))
        if wx in (72, 132):
            # Pale shadowy passenger silhouette sitting inside the haunted bus!
            db.ellipse([wx + 7, 41, wx + 15, 49], fill=(18, 20, 26, 255))
            db.rectangle([wx + 5, 48, wx + 17, 55], fill=(18, 20, 26, 255))
            db.point((wx + 9, 44), fill=(255, 58, 58, 255))
    # Eerie Yellow Fog Headlight on front-left
    db.rectangle([7, 68, 14, 76], fill=(255, 236, 128, 255))
    # Heavy Double Bus Wheels
    for wx in (28, 122, 146):
        db.ellipse([wx, 76, wx + 24, 100], fill=(20, 22, 30, 255))
        db.ellipse([wx + 4, 80, wx + 20, 96], fill=(92, 102, 122, 255))
        db.ellipse([wx + 8, 84, wx + 16, 92], fill=(228, 182, 74, 255))
    finalize_pixel_sprite(bus, 218, 130, weather=True).save(os.path.join(OUT_DIR, "tank_hull_bison.png"))

    # 3. 契约·民国鬼出租车 (tank_hull_wasp.png: Haunted Crimson-Amber Vintage Sedan Taxi facing LEFT!)
    tx = Image.new("RGBA", (186, 110), (0, 0, 0, 0))
    dt = ImageDraw.Draw(tx)
    # Glowing Red [鬼·TAXI] Roof Lamp
    grad_poly(tx, [(78, 24), (112, 24), (116, 35), (74, 35)], (255, 68, 58), (156, 24, 28), (255, 186, 168))
    # Cabin & Tinted Windows
    grad_poly(tx, [(46, 35), (142, 35), (158, 58), (34, 58)], (196, 142, 52), (98, 66, 24), (248, 206, 112))
    dt.polygon([(52, 39), (92, 39), (92, 55), (40, 55)], fill=(26, 32, 44, 255))
    dt.polygon([(98, 39), (138, 39), (150, 55), (98, 55)], fill=(26, 32, 44, 255))
    # Lower Haunted Crimson-Black Sedan Chassis + Gold Talisman Trim
    grad_poly(tx, [(8, 57), (174, 56), (176, 84), (10, 84)], (188, 42, 46), (86, 18, 24), (245, 112, 98))
    dt.rectangle([12, 66, 170, 71], fill=(238, 192, 74, 255))
    dt.rectangle([7, 63, 14, 72], fill=(255, 64, 64, 255))  # blood-red headlight!
    for wx in (28, 132):
        dt.ellipse([wx, 74, wx + 26, 100], fill=(20, 22, 30, 255))
        dt.ellipse([wx + 5, 79, wx + 21, 95], fill=(218, 172, 68, 255))
    finalize_pixel_sprite(tx, 218, 130, weather=True).save(os.path.join(OUT_DIR, "tank_hull_wasp.png"))

    # 4. 五秒计划·棺材钉巨炮 (tank_cannon_heavy.png: Golden Rail Cradling Blood-Red Coffin Nail!)
    cn = Image.new("RGBA", (114, 32), (0, 0, 0, 0))
    dc = ImageDraw.Draw(cn)
    grad_poly(cn, [(58, 4), (110, 4), (110, 27), (58, 27)], (242, 194, 74), (124, 86, 26), (255, 238, 152))
    # Giant Rusted Blood-Crimson Coffin Nail jutting left!
    grad_poly(cn, [(3, 15), (26, 8), (68, 9), (68, 22), (26, 23)], (218, 46, 48), (98, 18, 24), (255, 138, 122))
    for rx in (34, 48, 62):
        dc.rectangle([rx, 6, rx + 4, 25], fill=(255, 214, 92, 255))
    finalize_pixel_sprite(cn, 118, 34, weather=True).save(os.path.join(OUT_DIR, "tank_cannon_heavy.png"))

    # 5. 红白鬼烛发射巢 (tank_se_pod.png)
    se = Image.new("RGBA", (54, 30), (0, 0, 0, 0))
    ds = ImageDraw.Draw(se)
    grad_poly(se, [(8, 12), (48, 12), (48, 27), (8, 27)], (228, 182, 72), (108, 76, 24), (255, 232, 148))
    # Lit Red & White Ghost Candles standing in rack!
    for cx, col in [(14, (224, 42, 44, 255)), (24, (238, 244, 255, 255)), (34, (224, 42, 44, 255)), (42, (238, 244, 255, 255))]:
        ds.rectangle([cx, 5, cx + 5, 14], fill=col)
        ds.ellipse([cx + 1, 1, cx + 4, 5], fill=(92, 245, 212, 255))  # eerie green-cyan ghost candle flame!
    finalize_pixel_sprite(se, 56, 32, weather=True).save(os.path.join(OUT_DIR, "tank_se_pod.png"))


def build_mystery_ghosts():
    # 1. S级毁灭源头·饿死鬼 (boss_kronos.png: 266x184 Towering Bluish-Black Shroud Ghost in Haze!)
    im = Image.new("RGBA", (224, 154), (0, 0, 0, 0))
    d = ImageDraw.Draw(im)

    # Swirling 青黑色阴霾 Curse Cloud & Reaching Ghost-Slave Hands at Base!
    for i in range(9):
        mx = 14 + i * 21
        my = 108 + (i % 2) * 8
        d.ellipse([mx, my, mx + 38, my + 34], fill=(22, 46, 54, 255))
        d.ellipse([mx + 4, my + 3, mx + 32, my + 24], fill=(38, 78, 88, 255))
        # Reaching pale bluish-black ghost-infant hands!
        hx = mx + 12
        d.line([hx, my + 12, hx + 6, my - 6], fill=(104, 158, 168, 255), width=4)
        d.line([hx + 6, my - 6, hx + 11, my - 10], fill=(148, 208, 214, 255), width=2)

    # Tattered Dark Traditional Chinese Burial Shroud Robes (寿衣)
    grad_poly(
        im,
        [(54, 38), (138, 36), (168, 126), (38, 128)],
        (46, 58, 86),
        (18, 24, 38),
        (92, 118, 156),
    )
    # Crimson-gold funeral robe collar & haunting distended Ghost-Infant belly bulge!
    d.line([78, 38, 108, 68, 126, 38], fill=(168, 42, 52, 255), width=4)
    d.ellipse([82, 64, 138, 112], fill=(56, 96, 108, 255))
    d.ellipse([90, 70, 132, 104], fill=(88, 142, 154, 255))
    # Eerie faint Ghost-Baby face pressing outward inside torso!
    d.ellipse([104, 78, 124, 96], fill=(128, 188, 196, 255))
    d.rectangle([114, 83, 117, 86], fill=(20, 28, 36, 255))
    d.rectangle([120, 83, 122, 86], fill=(20, 28, 36, 255))

    # Elongated Bluish-Black Corpse Arms & Deadly Claws reaching RIGHT!
    grad_poly(im, [(122, 46), (198, 54), (196, 68), (120, 62)], (118, 174, 184), (52, 88, 98), (168, 222, 228))
    grad_poly(im, [(118, 68), (186, 82), (182, 95), (116, 82)], (98, 152, 164), (44, 76, 86))
    for cy in (52, 58, 64):
        d.line([194, cy, 214, cy - 3 + (cy - 52) // 2], fill=(186, 238, 242, 255), width=3)
    for cy in (82, 88, 93):
        d.line([182, cy, 200, cy + 2], fill=(164, 218, 224, 255), width=3)

    # Terrifying Starved Ghost Head (Pale青黑 skin, disheveled black hair, hollow glowing eyes, gaping curse jaw)
    grad_poly(im, [(74, 8), (128, 8), (134, 42), (70, 42)], (30, 34, 46), (14, 16, 24))
    grad_poly(im, [(84, 14), (126, 14), (128, 44), (86, 44)], (126, 182, 192), (64, 108, 118), (176, 228, 234))
    # Hollow abyssal eye sockets with eerie青白/猩红 glow!
    d.ellipse([102, 21, 112, 29], fill=(16, 20, 28, 255))
    d.ellipse([116, 21, 124, 29], fill=(16, 20, 28, 255))
    d.rectangle([106, 24, 109, 27], fill=(128, 255, 232, 255))
    d.rectangle([119, 24, 122, 27], fill=(128, 255, 232, 255))
    # Dark gaping mouth exhaling青黑 curse mist
    d.polygon([(106, 33), (126, 33), (124, 42), (108, 41)], fill=(18, 22, 32, 255))

    finalize_pixel_sprite(im, 266, 184, weather=True).save(os.path.join(OUT_DIR, "boss_kronos.png"))

    # 2. A级·敲门鬼老人 (enemy_guardian.png: Hunched Old Man in Black Republic Long-Robe + Corpse Spots + Knocking Hand!)
    kn = Image.new("RGBA", (126, 114), (0, 0, 0, 0))
    dk = ImageDraw.Draw(kn)
    # Long Dark Republic-Era Gown (黑色长衫)
    grad_poly(kn, [(32, 30), (76, 30), (88, 106), (26, 106)], (52, 56, 70), (20, 22, 30), (88, 94, 114))
    dk.line([58, 32, 64, 104], fill=(28, 30, 40, 255), width=2)
    # Hunched Elderly Head with Pale Dead Skin, Corpse Spots (尸斑) & Dead White Eyes!
    grad_poly(kn, [(44, 10), (78, 12), (78, 36), (46, 36)], (188, 184, 172), (118, 112, 102), (222, 218, 208))
    for sx, sy in [(52, 18), (61, 28), (55, 31), (68, 16)]:
        dk.ellipse([sx, sy, sx + 4, sy + 3], fill=(64, 58, 52, 255))  # eerie corpse spots!
    dk.rectangle([62, 19, 68, 23], fill=(238, 242, 248, 255))  # pupil-less dead white eyes!
    dk.rectangle([71, 19, 76, 23], fill=(238, 242, 248, 255))
    # Raised Stiff Right Arm Knocking the Air ("咚、咚咚" crimson soundwaves!)
    grad_poly(kn, [(64, 40), (104, 34), (104, 46), (64, 52)], (58, 62, 78), (24, 26, 36))
    dk.ellipse([100, 32, 112, 44], fill=(176, 172, 160, 255))
    for r_arc in (8, 14):
        dk.arc([104 - r_arc, 38 - r_arc, 104 + r_arc, 38 + r_arc], -55, 55, fill=(255, 58, 64, 255), width=2)
    finalize_pixel_sprite(kn, 146, 132, weather=True).save(os.path.join(OUT_DIR, "enemy_guardian.png"))

    # 3. 青黑鬼奴 (enemy_scorpion.png)
    gs = Image.new("RGBA", (104, 82), (0, 0, 0, 0))
    dgs = ImageDraw.Draw(gs)
    grad_poly(gs, [(28, 28), (64, 26), (74, 76), (22, 76)], (56, 88, 98), (24, 42, 48), (98, 146, 158))
    dgs.ellipse([38, 8, 68, 34], fill=(96, 148, 156, 255))
    dgs.rectangle([54, 17, 64, 21], fill=(228, 242, 245, 255))
    grad_poly(gs, [(58, 34), (94, 30), (94, 40), (58, 44)], (108, 164, 174), (48, 82, 92))
    finalize_pixel_sprite(gs, 116, 92, weather=True).save(os.path.join(OUT_DIR, "enemy_scorpion.png"))

    # 4. 福仁商场无头换头鬼影 (enemy_turret.png)
    hl = Image.new("RGBA", (96, 88), (0, 0, 0, 0))
    dhl = ImageDraw.Draw(hl)
    # Tall eerie pitch-black headless shadow silhouette holding a pale floating head!
    grad_poly(hl, [(24, 22), (62, 22), (72, 82), (18, 82)], (44, 38, 58), (14, 12, 22), (96, 78, 126))
    dhl.ellipse([36, 18, 52, 25], fill=(196, 36, 46, 255))  # severed neck crimson mist!
    dhl.line([56, 36, 80, 34], fill=(32, 28, 44, 255), width=6)
    dhl.ellipse([72, 22, 90, 40], fill=(186, 192, 204, 255))  # floating pale mannequin/human head!
    dhl.rectangle([82, 28, 86, 31], fill=(255, 48, 52, 255))
    finalize_pixel_sprite(hl, 110, 100, weather=True).save(os.path.join(OUT_DIR, "enemy_turret.png"))

    # 5. 民国鬼镜诡影 (enemy_crawler.png: Ornate Bronze Ghost Mirror w/ Reaching Spectral Figure!)
    mr = Image.new("RGBA", (82, 68), (0, 0, 0, 0))
    dmr = ImageDraw.Draw(mr)
    grad_poly(mr, [(14, 6), (52, 6), (56, 62), (10, 62)], (188, 146, 68), (78, 56, 24), (242, 204, 118))
    dmr.ellipse([18, 12, 48, 54], fill=(28, 48, 66, 255))
    dmr.ellipse([22, 16, 44, 50], fill=(72, 138, 168, 255))
    # Pale spectral hand clawing out of the mirror surface!
    grad_poly(mr, [(36, 26), (76, 24), (74, 38), (36, 38)], (196, 232, 245), (88, 136, 158))
    finalize_pixel_sprite(mr, 92, 76, weather=True).save(os.path.join(OUT_DIR, "enemy_crawler.png"))


if __name__ == "__main__":
    build_dachang_backgrounds()
    build_yang_jian_sprite()
    build_wang_xiaoming_and_zhang_wei()
    build_mystery_vehicles()
    build_mystery_ghosts()
    print("MYSTERY_REVIVAL_ASSETS_OK")
