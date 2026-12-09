import math
import os
from collections import deque
from PIL import Image, ImageDraw

BRAIN_DIR = r"C:\Users\20969\.gemini\antigravity\brain\54f151d9-d733-4961-800c-133354df081a"
OUT_DIR = r"d:\Antigravity\iron-horizon\assets"
os.makedirs(OUT_DIR, exist_ok=True)

BG_DESERT_SRC = os.path.join(BRAIN_DIR, "wasteland_sunset_battle_bg_1795599012177.jpg")
BG_BUNKER_SRC = os.path.join(BRAIN_DIR, "bunker_b07_battle_bg_1795599015694.jpg")
KAIN_SRC = os.path.join(BRAIN_DIR, "kain_battle_sprite_1795599015476.jpg")

BAYER_4X4 = [
    [0, 8, 2, 10],
    [12, 4, 14, 6],
    [3, 11, 1, 9],
    [15, 7, 13, 5],
]


def process_backgrounds():
    for src, out_name in [(BG_DESERT_SRC, "bg_desert.png"), (BG_BUNKER_SRC, "bg_bunker.png")]:
        im = Image.open(src).convert("RGB")
        target_w, target_h = 960, 380
        src_ratio = im.width / im.height
        dst_ratio = target_w / target_h
        if src_ratio > dst_ratio:
            new_w = int(im.height * dst_ratio)
            left = (im.width - new_w) // 2
            im = im.crop((left, 0, left + new_w, im.height))
        else:
            new_h = int(im.width / dst_ratio)
            top = int((im.height - new_h) * 0.42)
            im = im.crop((0, top, im.width, top + new_h))
        # Preserve fine HD-2D pixel density (960x380 crisp)
        crisp = im.resize((target_w, target_h), Image.Resampling.NEAREST)
        crisp.save(os.path.join(OUT_DIR, out_name))


def extract_chroma_green(src_path: str, target_height: int, out_name: str):
    im = Image.open(src_path).convert("RGBA")
    w, h = im.size
    px = im.load()

    def is_green_bg(r: int, g: int, b: int) -> bool:
        return g > 105 and (g - r) > 42 and (g - b) > 42

    visited = bytearray(w * h)
    q = deque()
    for x in range(w):
        for y in (0, h - 1):
            idx = y * w + x
            r, g, b, _ = px[x, y]
            if is_green_bg(r, g, b):
                visited[idx] = 1
                q.append((x, y))
    for y in range(h):
        for x in (0, w - 1):
            idx = y * w + x
            if not visited[idx]:
                r, g, b, _ = px[x, y]
                if is_green_bg(r, g, b):
                    visited[idx] = 1
                    q.append((x, y))

    while q:
        cx, cy = q.popleft()
        px[cx, cy] = (0, 0, 0, 0)
        for nx, ny in ((cx - 1, cy), (cx + 1, cy), (cx, cy - 1), (cx, cy + 1)):
            if 0 <= nx < w and 0 <= ny < h:
                nidx = ny * w + nx
                if not visited[nidx]:
                    r, g, b, _ = px[nx, ny]
                    if is_green_bg(r, g, b):
                        visited[nidx] = 1
                        q.append((nx, ny))

    for y in range(1, h - 1):
        for x in range(1, w - 1):
            r, g, b, a = px[x, y]
            if a == 0:
                continue
            has_trans_nb = any(
                px[nx, ny][3] == 0
                for nx, ny in ((x - 1, y), (x + 1, y), (x, y - 1), (x, y + 1))
            )
            if has_trans_nb and g > max(r, b):
                if g > 150 and r < 95 and b < 95:
                    px[x, y] = (0, 0, 0, 0)
                else:
                    clamped_g = min(g, max(r, b))
                    px[x, y] = (r // 2, clamped_g // 2, b // 2, 255)

    bbox = im.getbbox()
    if bbox:
        im = im.crop(bbox)

    scale = target_height / im.height
    nw = max(1, int(round(im.width * scale)))
    out = im.resize((nw, target_height), Image.Resampling.NEAREST)
    out.save(os.path.join(OUT_DIR, out_name))


def finalize_pixel_sprite(im: Image.Image, out_w: int, out_h: int, weather=True) -> Image.Image:
    """
    Applies Bayer pixel dithering shading + surface micro-texture + clean 1px dark outline
    reading strictly from the source mask (never bleeding into transparent space!).
    """
    w, h = im.size
    src = im.load()

    if weather:
        for y in range(h):
            light_bias = 1.12 - (y / max(1, h)) * 0.24
            for x in range(w):
                r, g, b, a = src[x, y]
                if a <= 128:
                    continue
                bayer = (BAYER_4X4[y & 3][x & 3] / 16.0) - 0.5
                # Quantize & dither subtly for genuine 32-bit pixel cluster texture
                factor = light_bias + bayer * 0.11
                nr = max(0, min(255, int((r * factor) // 6 * 6)))
                ng = max(0, min(255, int((g * factor) // 6 * 6)))
                nb = max(0, min(255, int((b * factor) // 6 * 6)))
                src[x, y] = (nr, ng, nb, 255)

    # Crisp 1px dark outline reading ONLY from snapshot of opaque pixels
    opaque = [[src[x, y][3] > 128 for x in range(w)] for y in range(h)]
    out = Image.new("RGBA", (w + 2, h + 2), (0, 0, 0, 0))
    dst = out.load()
    for y in range(h):
        for x in range(w):
            if opaque[y][x]:
                dst[x + 1, y + 1] = src[x, y]

    outline_col = (18, 16, 26, 255)
    for y in range(h + 2):
        for x in range(w + 2):
            sy, sx = y - 1, x - 1
            if 0 <= sy < h and 0 <= sx < w and opaque[sy][sx]:
                continue
            # Check 4-neighbors in original opaque grid
            hit = False
            for dx, dy in ((-1, 0), (1, 0), (0, -1), (0, 1)):
                nx, ny = sx + dx, sy + dy
                if 0 <= nx < w and 0 <= ny < h and opaque[ny][nx]:
                    hit = True
                    break
            if hit:
                dst[x, y] = outline_col

    return out.resize((out_w, out_h), Image.Resampling.NEAREST)


def grad_poly(im: Image.Image, pts, col_top, col_bot, col_rim=None):
    mask = Image.new("L", im.size, 0)
    ImageDraw.Draw(mask).polygon(pts, fill=255)
    ys = [p[1] for p in pts]
    y0, y1 = max(0, int(min(ys))), min(im.height - 1, int(max(ys)))
    span = max(1, y1 - y0)
    px = im.load()
    mp = mask.load()
    for y in range(y0, y1 + 1):
        t = (y - y0) / span
        r = int(col_top[0] + (col_bot[0] - col_top[0]) * t)
        g = int(col_top[1] + (col_bot[1] - col_top[1]) * t)
        b = int(col_top[2] + (col_bot[2] - col_top[2]) * t)
        for x in range(im.width):
            if mp[x, y] > 128:
                if col_rim and y - 1 >= 0 and mp[x, y - 1] == 0:
                    px[x, y] = (*col_rim, 255)
                else:
                    px[x, y] = (r, g, b, 255)


def build_lin_sprite():
    # High-detail 88x98 native pixel canvas -> 96x106 crisp anime RPG heroine facing LEFT!
    im = Image.new("RGBA", (88, 98), (0, 0, 0, 0))
    d = ImageDraw.Draw(im)

    # Fluttering crimson scarf tails (right)
    grad_poly(im, [(46, 33), (72, 27), (78, 33), (54, 39)], (232, 68, 56), (148, 28, 32), (255, 132, 108))
    grad_poly(im, [(48, 37), (68, 41), (64, 47), (46, 42)], (196, 44, 42), (118, 22, 26))

    # Back leg & boot (right)
    grad_poly(im, [(45, 58), (55, 58), (62, 80), (52, 80)], (218, 152, 52), (146, 92, 28))
    grad_poly(im, [(51, 79), (63, 79), (66, 92), (49, 92)], (96, 78, 68), (44, 36, 38), (148, 124, 108))

    # Front leg, knee guard & boot (left)
    grad_poly(im, [(31, 58), (43, 58), (37, 80), (26, 80)], (242, 180, 68), (168, 110, 34), (255, 216, 118))
    grad_poly(im, [(26, 66), (35, 66), (34, 74), (25, 74)], (132, 148, 178), (58, 68, 88), (196, 212, 238))
    grad_poly(im, [(20, 79), (37, 79), (37, 92), (18, 92)], (108, 86, 74), (46, 38, 40), (164, 138, 118))
    # Boot laces
    for ly in (82, 85, 88):
        d.line([23, ly, 28, ly], fill=(218, 196, 168, 255))

    # Waist Rolled Mechanic Jacket + Amber Coverall Torso + Tool Belt
    grad_poly(im, [(31, 35), (52, 35), (54, 59), (29, 59)], (245, 186, 72), (172, 112, 36), (255, 222, 128))
    # Dark mechanic tank-top V-neck + bib straps
    d.polygon([(34, 36), (44, 36), (42, 46), (35, 46)], fill=(42, 48, 64, 255))
    d.rectangle([33, 36, 36, 48], fill=(238, 176, 62, 255))
    d.rectangle([43, 36, 46, 48], fill=(238, 176, 62, 255))
    # Leather tool belt & pouches
    grad_poly(im, [(28, 53), (55, 53), (55, 59), (28, 59)], (118, 82, 52), (62, 42, 28), (168, 126, 84))
    d.rectangle([36, 54, 41, 58], fill=(242, 206, 96, 255))
    grad_poly(im, [(46, 52), (54, 52), (55, 62), (46, 62)], (136, 94, 58), (74, 48, 32))

    # Red mechanic scarf collar
    grad_poly(im, [(31, 31), (50, 31), (51, 38), (30, 38)], (232, 64, 54), (146, 28, 30), (255, 124, 104))

    # Expressive Anime Head & Hair (facing LEFT)
    # Back spiky chestnut hair
    grad_poly(im, [(30, 9), (53, 8), (60, 20), (56, 32), (31, 31)], (158, 92, 52), (88, 46, 28), (214, 138, 82))
    # Face profile & chin
    grad_poly(im, [(31, 18), (46, 18), (46, 31), (33, 31), (30, 26)], (248, 206, 172), (222, 168, 132))
    # Eye (sharp expressive cyan-amber eye looking left)
    d.rectangle([34, 22, 38, 26], fill=(24, 22, 34, 255))
    d.rectangle([35, 23, 37, 25], fill=(82, 224, 248, 255))
    d.point((36, 23), fill=(255, 255, 255, 255))
    # Smile / confident mouth
    d.line([33, 28, 36, 28], fill=(178, 98, 86, 255))
    # Layered bangs
    d.polygon([(28, 15), (50, 12), (54, 22), (47, 19), (43, 24), (39, 19), (31, 21)], fill=(168, 96, 54, 255))
    # Cyan Welding Goggles on forehead!
    grad_poly(im, [(29, 11), (49, 11), (49, 18), (29, 18)], (132, 148, 176), (56, 66, 86), (204, 218, 242))
    d.rectangle([31, 13, 37, 17], fill=(86, 232, 255, 255))
    d.rectangle([40, 13, 46, 17], fill=(86, 232, 255, 255))
    d.line([32, 13, 35, 13], fill=(255, 255, 255, 255))
    d.line([41, 13, 44, 13], fill=(255, 255, 255, 255))

    # Oversized Heavy Industrial Power-Wrench & Gloved Hands!
    d.line([14, 43, 66, 18], fill=(58, 68, 88, 255), width=6)
    d.line([14, 41, 66, 16], fill=(164, 182, 210, 255), width=2)
    # Wrench Heavy Jaws on the left with glowing electric arc!
    grad_poly(im, [(4, 35), (20, 32), (23, 41), (8, 42)], (245, 188, 66), (176, 118, 32), (255, 232, 138))
    grad_poly(im, [(7, 46), (22, 44), (21, 52), (8, 52)], (214, 152, 46), (142, 92, 26))
    d.rectangle([10, 41, 17, 45], fill=(104, 242, 255, 255))
    d.line([11, 43, 16, 43], fill=(255, 255, 255, 255))
    # Front arm & fingerless mechanic glove gripping shaft
    d.line([39, 42, 24, 40], fill=(242, 196, 158, 255), width=5)
    grad_poly(im, [(20, 37), (27, 37), (27, 44), (20, 44)], (112, 86, 68), (54, 42, 38), (158, 128, 104))

    final = finalize_pixel_sprite(im, 96, 106, weather=True)
    final.save(os.path.join(OUT_DIR, "char_lin.png"))


def build_bolt_sprite():
    # High-detail 88x66 native pixel canvas -> 98x74 cybernetic battle shepherd facing LEFT!
    im = Image.new("RGBA", (88, 66), (0, 0, 0, 0))
    d = ImageDraw.Draw(im)

    # Bushy Shepherd Tail (right)
    grad_poly(im, [(64, 30), (81, 21), (84, 27), (67, 37)], (148, 104, 66), (68, 48, 36), (192, 142, 92))

    # Hind leg + Cybernetic Titanium Front Leg + Fur Front Leg
    grad_poly(im, [(54, 38), (66, 38), (72, 58), (63, 58)], (168, 116, 68), (92, 62, 40))
    grad_poly(im, [(23, 39), (33, 39), (25, 58), (16, 58)], (178, 196, 222), (78, 92, 116), (232, 242, 255))
    grad_poly(im, [(33, 39), (42, 39), (38, 58), (29, 58)], (192, 136, 82), (108, 72, 46))
    # Paws
    d.rectangle([14, 56, 24, 60], fill=(196, 212, 236, 255))
    d.rectangle([27, 56, 37, 60], fill=(208, 152, 96, 255))
    d.rectangle([60, 56, 72, 60], fill=(184, 128, 78, 255))

    # Muscular Body & Titanium Combat Harness
    grad_poly(im, [(24, 27), (67, 28), (64, 44), (26, 44)], (142, 98, 62), (72, 48, 34))
    grad_poly(im, [(28, 27), (58, 27), (55, 42), (30, 42)], (196, 212, 236), (86, 100, 126), (242, 248, 255))
    # Harness rivets & red collar scarf
    for rx in (34, 42, 50):
        d.point((rx, 30), fill=(52, 62, 82, 255))
        d.point((rx, 39), fill=(52, 62, 82, 255))
    grad_poly(im, [(21, 25), (34, 26), (32, 36), (20, 34)], (232, 62, 52), (142, 26, 28), (255, 122, 102))

    # Twin Micro-Rocket Launcher Pod on Back!
    grad_poly(im, [(35, 16), (60, 16), (60, 27), (35, 27)], (138, 154, 182), (56, 66, 86), (208, 222, 245))
    d.rectangle([30, 18, 36, 21], fill=(238, 68, 52, 255))
    d.rectangle([30, 23, 36, 26], fill=(238, 68, 52, 255))
    d.rectangle([43, 19, 55, 22], fill=(238, 182, 68, 255))

    # Shepherd Head, Pointed Ears & Cyber-Visor facing LEFT
    grad_poly(im, [(20, 6), (26, 18), (17, 18)], (132, 90, 56), (68, 46, 32))
    grad_poly(im, [(27, 5), (34, 18), (24, 18)], (178, 124, 76), (92, 62, 42), (222, 166, 108))
    grad_poly(im, [(8, 21), (19, 16), (33, 16), (33, 30), (11, 30)], (196, 140, 86), (118, 80, 50), (235, 182, 122))
    grad_poly(im, [(6, 21), (19, 20), (19, 28), (8, 28)], (86, 66, 56), (42, 32, 30))
    d.line([10, 27, 17, 27], fill=(250, 250, 255, 255))  # sharp white fangs!
    # Cyan Tactical Visor over Eye
    d.rectangle([17, 19, 25, 23], fill=(28, 38, 54, 255))
    d.rectangle([18, 20, 24, 22], fill=(92, 238, 255, 255))

    final = finalize_pixel_sprite(im, 98, 74, weather=True)
    final.save(os.path.join(OUT_DIR, "char_bolt.png"))


def build_modular_tank_sprites():
    # High-detail 186x110 native pixel canvas -> 218x130 "Azure Wolf Mk-I" facing LEFT!
    im = Image.new("RGBA", (186, 110), (0, 0, 0, 0))
    d = ImageDraw.Draw(im)

    # Rear twin armored exhaust stacks & heat vents (right)
    grad_poly(im, [(156, 30), (172, 30), (174, 56), (156, 56)], (132, 146, 172), (54, 62, 78), (196, 210, 234))
    d.rectangle([162, 27, 170, 31], fill=(245, 132, 56, 255))

    # Caterpillar Track & Bogie Suspension Assembly
    grad_poly(im, [(18, 70), (168, 70), (177, 82), (162, 102), (30, 102), (12, 82)], (86, 98, 122), (34, 38, 50), (148, 162, 188))
    d.polygon([(22, 74), (164, 74), (171, 82), (158, 98), (34, 98), (17, 82)], fill=(42, 48, 62, 255))
    for tx in range(20, 166, 5):
        d.rectangle([tx, 70, tx + 3, 73], fill=(154, 168, 194, 255))
        d.rectangle([tx, 99, tx + 3, 102], fill=(124, 138, 162, 255))

    # Drive Sprocket (left), Idler (right) & 6 Detailed Bogie Road Wheels
    for i in range(6):
        wx = 30 + i * 22
        wy = 79
        d.ellipse([wx, wy, wx + 18, wy + 18], fill=(24, 26, 36, 255))
        d.ellipse([wx + 2, wy + 2, wx + 16, wy + 16], fill=(104, 118, 144, 255))
        d.ellipse([wx + 5, wy + 5, wx + 13, wy + 13], fill=(56, 64, 82, 255))
        d.ellipse([wx + 7, wy + 7, wx + 11, wy + 11], fill=(232, 182, 78, 255))
    # Front drive sprocket
    d.ellipse([15, 75, 29, 89], fill=(92, 106, 132, 255))
    d.ellipse([19, 79, 25, 85], fill=(224, 174, 72, 255))

    # Sloped Reactive Armor Side Skirts & Glacis Hull (Cobalt Blue + Weathered Steel)
    grad_poly(
        im,
        [(10, 61), (34, 46), (164, 46), (175, 64), (169, 77), (16, 77)],
        (106, 158, 222),
        (38, 68, 114),
        (192, 226, 255),
    )
    # Armor Skirt Subdivision Seams, Bolts & Mud Weathering
    for sx in (48, 78, 108, 138):
        d.line([sx, 48, sx - 5, 76], fill=(28, 48, 82, 255), width=2)
        d.line([sx + 2, 48, sx - 3, 76], fill=(138, 184, 238, 255), width=1)
        d.point((sx + 5, 52), fill=(214, 236, 255, 255))
        d.point((sx - 1, 72), fill=(214, 236, 255, 255))

    # Bold Crimson Wolf-Fang Nose Emblem!
    grad_poly(
        im,
        [(16, 62), (84, 59), (70, 67), (88, 69), (20, 72)],
        (242, 78, 64),
        (158, 32, 32),
        (255, 162, 138),
    )

    # Low-Profile Composite Turret + Commander Cupola + Smoke Dischargers
    grad_poly(
        im,
        [(48, 32), (66, 19), (128, 19), (140, 35), (137, 48), (45, 48)],
        (118, 170, 232),
        (44, 78, 128),
        (206, 234, 255),
    )
    d.line([78, 21, 74, 47], fill=(32, 58, 98, 255), width=2)
    d.line([108, 21, 110, 47], fill=(32, 58, 98, 255), width=2)
    # Commander Cupola & Periscope
    grad_poly(im, [(92, 11), (118, 11), (120, 20), (90, 20)], (152, 168, 196), (68, 80, 104), (218, 232, 252))
    # Glowing Cyan Fire-Control Laser Rangefinder on front turret cheek
    d.rectangle([50, 31, 65, 41], fill=(22, 30, 46, 255))
    d.rectangle([52, 33, 63, 39], fill=(82, 234, 255, 255))
    d.line([53, 34, 60, 34], fill=(235, 255, 255, 255))

    finalize_pixel_sprite(im, 218, 130, weather=True).save(os.path.join(OUT_DIR, "tank_hull.png"))

    # Standard 105mm/140mm Fluted Cannon Barrel (96x24 native -> 100x26)
    c1 = Image.new("RGBA", (96, 24), (0, 0, 0, 0))
    dc1 = ImageDraw.Draw(c1)
    grad_poly(c1, [(58, 4), (93, 4), (93, 19), (58, 19)], (164, 184, 214), (62, 74, 98), (226, 238, 255))
    grad_poly(c1, [(14, 7), (60, 7), (60, 16), (14, 16)], (198, 216, 240), (82, 96, 122), (245, 250, 255))
    grad_poly(c1, [(3, 4), (16, 4), (16, 19), (3, 19)], (152, 168, 196), (56, 66, 86), (218, 232, 252))
    dc1.rectangle([6, 8, 10, 15], fill=(24, 26, 36, 255))
    finalize_pixel_sprite(c1, 100, 26, weather=True).save(os.path.join(OUT_DIR, "tank_cannon_std.png"))

    # Heavy 205mm Crimson Siege Cannon Barrel (114x32 native -> 118x34)
    c2 = Image.new("RGBA", (114, 32), (0, 0, 0, 0))
    dc2 = ImageDraw.Draw(c2)
    grad_poly(c2, [(68, 4), (110, 4), (110, 27), (68, 27)], (232, 86, 72), (118, 28, 32), (255, 168, 146))
    grad_poly(c2, [(18, 7), (70, 7), (70, 24), (18, 24)], (245, 108, 88), (138, 36, 38), (255, 196, 174))
    for rx in (32, 45, 58):
        dc2.rectangle([rx, 7, rx + 4, 24], fill=(242, 192, 78, 255))
    grad_poly(c2, [(3, 4), (20, 4), (20, 27), (3, 27)], (168, 184, 212), (62, 72, 94), (232, 242, 255))
    dc2.rectangle([7, 9, 12, 22], fill=(24, 26, 36, 255))
    finalize_pixel_sprite(c2, 118, 34, weather=True).save(os.path.join(OUT_DIR, "tank_cannon_heavy.png"))

    # Hull Rotary Vulcan Sub-Gun (46x16 native -> 48x18)
    vg = Image.new("RGBA", (46, 16), (0, 0, 0, 0))
    dv = ImageDraw.Draw(vg)
    grad_poly(vg, [(24, 3), (43, 3), (43, 13), (24, 13)], (228, 182, 82), (112, 82, 36), (255, 228, 142))
    for by in (4, 8, 12):
        dv.line([3, by, 25, by], fill=(238, 196, 96, 255), width=2)
    dv.rectangle([8, 3, 11, 13], fill=(82, 94, 118, 255))
    finalize_pixel_sprite(vg, 48, 18, weather=True).save(os.path.join(OUT_DIR, "tank_vulcan.png"))

    # Turret Roof S-E Missile Pod (54x30 native -> 56x32)
    se = Image.new("RGBA", (54, 30), (0, 0, 0, 0))
    ds = ImageDraw.Draw(se)
    grad_poly(se, [(6, 5), (50, 5), (50, 26), (6, 26)], (158, 176, 206), (62, 74, 96), (222, 236, 255))
    for wy in (8, 17):
        ds.rectangle([3, wy, 10, wy + 5], fill=(238, 64, 52, 255))
        ds.line([4, wy + 1, 8, wy + 1], fill=(255, 196, 148, 255))
    ds.rectangle([18, 9, 42, 14], fill=(238, 184, 68, 255))
    finalize_pixel_sprite(se, 56, 32, weather=True).save(os.path.join(OUT_DIR, "tank_se_pod.png"))


def build_boss_kronos():
    # High-detail 224x154 native pixel canvas -> 266x184 Wanted Boss Kronos facing RIGHT!
    im = Image.new("RGBA", (224, 154), (0, 0, 0, 0))
    d = ImageDraw.Draw(im)

    # 1. Segmented Mutated Sandworm Carapace & Chitin Spikes (left-rear)
    for seg in range(6):
        sx = 12 + seg * 16
        sy = 68 - seg * 7
        sw, sh = 38, 52
        d.ellipse([sx, sy, sx + sw, sy + sh], fill=(98, 28, 46, 255))
        d.ellipse([sx + 3, sy + 3, sx + sw - 4, sy + sh - 7], fill=(162, 52, 74, 255))
        d.ellipse([sx + 6, sy + 5, sx + sw - 12, sy + 18], fill=(218, 92, 106, 255))
        grad_poly(im, [(sx + 12, sy + 2), (sx + 5, sy - 14), (sx + 23, sy + 4)], (242, 198, 126), (146, 98, 52))

    # 2. Heavy Siege Tank Crusher Treads
    grad_poly(
        im,
        [(28, 108), (186, 108), (198, 124), (182, 146), (38, 146), (18, 124)],
        (108, 88, 76),
        (38, 30, 34),
        (168, 138, 112),
    )
    for i in range(6):
        wx = 40 + i * 24
        d.ellipse([wx, 118, wx + 20, 138], fill=(26, 22, 28, 255))
        d.ellipse([wx + 3, 121, wx + 17, 135], fill=(172, 118, 58, 255))
        d.ellipse([wx + 7, 125, wx + 13, 131], fill=(245, 202, 104, 255))

    # Yellow-black siege hazard armor skirt
    grad_poly(im, [(32, 95), (178, 95), (182, 110), (30, 110)], (214, 158, 68), (118, 78, 36), (252, 212, 122))
    for hx in range(42, 172, 16):
        d.polygon([(hx, 97), (hx + 8, 97), (hx + 3, 108), (hx - 5, 108)], fill=(34, 28, 32, 255))

    # 3. Fused Bio-Mechanical Upper Hull & Glowing Plasma Veins
    grad_poly(im, [(68, 50), (156, 47), (176, 78), (170, 96), (62, 96)], (196, 64, 82), (96, 26, 42), (242, 118, 128))
    d.line([82, 72, 112, 65, 138, 75, 156, 68], fill=(255, 156, 72, 255), width=3)
    d.line([82, 72, 112, 65, 138, 75], fill=(255, 236, 148, 255), width=1)

    # 4. Dorsal Twin Heavy Siege Howitzer Turret pointing RIGHT!
    grad_poly(im, [(78, 20), (146, 20), (150, 50), (74, 50)], (204, 152, 76), (92, 62, 34), (248, 212, 134))
    grad_poly(im, [(142, 22), (208, 22), (208, 33), (142, 33)], (188, 202, 226), (72, 82, 104), (242, 248, 255))
    grad_poly(im, [(142, 37), (208, 37), (208, 48), (142, 48)], (188, 202, 226), (72, 82, 104), (242, 248, 255))
    grad_poly(im, [(202, 19), (216, 19), (216, 35), (202, 35)], (214, 166, 86), (98, 68, 38), (255, 218, 138))
    grad_poly(im, [(202, 35), (216, 35), (216, 51), (202, 51)], (214, 166, 86), (98, 68, 38), (255, 218, 138))

    # 5. Massive Spinning Steel Siege Drill Jaw & Mandible Tusks (front-right)
    grad_poly(im, [(160, 65), (219, 83), (160, 101)], (204, 218, 242), (76, 88, 112), (248, 252, 255))
    for dx in range(168, 210, 10):
        off = (dx - 168) // 4
        d.line([dx, 69 + off, dx - 5, 97 - off], fill=(42, 48, 64, 255), width=3)
        d.line([dx + 3, 70 + off, dx - 2, 84], fill=(255, 255, 255, 255), width=1)
    grad_poly(im, [(152, 56), (192, 62), (176, 71), (152, 67)], (242, 204, 142), (148, 106, 62))
    grad_poly(im, [(152, 99), (188, 98), (174, 107), (152, 105)], (218, 174, 112), (128, 88, 48))

    # Glowing Crimson Bio-Optic Eyes
    d.ellipse([138, 56, 156, 69], fill=(255, 52, 42, 255))
    d.ellipse([143, 59, 152, 66], fill=(255, 234, 128, 255))
    d.ellipse([124, 62, 135, 71], fill=(255, 72, 48, 255))

    finalize_pixel_sprite(im, 266, 184, weather=True).save(os.path.join(OUT_DIR, "boss_kronos.png"))


def build_wasteland_enemies():
    # 1. Mutant Armored Sand Scorpion (104x82 -> 116x92 facing RIGHT)
    sc = Image.new("RGBA", (104, 82), (0, 0, 0, 0))
    d = ImageDraw.Draw(sc)
    tail_pts = [(20, 42), (14, 27), (20, 13), (36, 7), (53, 10)]
    for tx, ty in tail_pts:
        d.ellipse([tx, ty, tx + 17, ty + 15], fill=(98, 36, 126, 255))
        d.ellipse([tx + 3, ty + 2, tx + 14, ty + 9], fill=(176, 78, 210, 255))
    grad_poly(sc, [(64, 9), (86, 17), (67, 23)], (255, 196, 88), (224, 58, 42), (255, 242, 168))
    for lx in (24, 35, 46, 57):
        d.line([lx + 5, 54, lx, 67, lx + 3, 76], fill=(76, 28, 98, 255), width=3)
        d.line([lx + 5, 54, lx + 1, 66], fill=(176, 92, 210, 255), width=1)
    grad_poly(sc, [(22, 38), (72, 36), (76, 52), (68, 63), (24, 62)], (188, 86, 222), (82, 28, 108), (235, 148, 255))
    grad_poly(sc, [(64, 36), (98, 28), (92, 39), (75, 43), (96, 46), (88, 53), (64, 49)], (242, 78, 68), (148, 28, 34), (255, 168, 142))
    grad_poly(sc, [(62, 52), (90, 55), (84, 66), (62, 61)], (204, 52, 52), (122, 22, 28))
    d.rectangle([66, 44, 71, 49], fill=(98, 255, 138, 255))
    finalize_pixel_sprite(sc, 116, 92, weather=True).save(os.path.join(OUT_DIR, "enemy_scorpion.png"))

    # 2. Rogue Autonomous Turret Walker (96x88 -> 110x100 facing RIGHT)
    tr = Image.new("RGBA", (96, 88), (0, 0, 0, 0))
    dt = ImageDraw.Draw(tr)
    for lx, foot_x in [(24, 12), (42, 42), (60, 72)]:
        dt.line([lx, 50, foot_x + 4, 68, foot_x, 82], fill=(72, 84, 106, 255), width=6)
        dt.line([lx, 50, foot_x + 4, 68], fill=(156, 174, 204, 255), width=2)
        grad_poly(tr, [(foot_x - 5, 77), (foot_x + 9, 77), (foot_x + 11, 84), (foot_x - 7, 84)], (152, 168, 196), (54, 62, 78))
    grad_poly(tr, [(20, 15), (68, 15), (72, 54), (18, 54)], (238, 182, 78), (108, 72, 32), (255, 228, 148))
    dt.rectangle([36, 24, 66, 35], fill=(22, 20, 32, 255))
    dt.ellipse([50, 25, 62, 34], fill=(255, 52, 48, 255))
    dt.ellipse([54, 27, 59, 31], fill=(255, 218, 178, 255))
    grad_poly(tr, [(58, 38), (91, 38), (91, 44), (58, 44)], (196, 212, 236), (68, 78, 98), (242, 248, 255))
    grad_poly(tr, [(58, 47), (91, 47), (91, 53), (58, 53)], (196, 212, 236), (68, 78, 98), (242, 248, 255))
    finalize_pixel_sprite(tr, 110, 100, weather=True).save(os.path.join(OUT_DIR, "enemy_turret.png"))

    # 3. Boom Crawler Mine Drone (82x68 -> 92x76 facing RIGHT)
    bm = Image.new("RGBA", (82, 68), (0, 0, 0, 0))
    db = ImageDraw.Draw(bm)
    grad_poly(bm, [(12, 44), (68, 44), (72, 61), (10, 61)], (132, 148, 176), (44, 50, 66))
    for wx in (18, 35, 52):
        db.ellipse([wx, 48, wx + 11, 59], fill=(224, 172, 68, 255))
    db.ellipse([15, 12, 65, 52], fill=(138, 32, 34, 255))
    db.ellipse([19, 15, 61, 47], fill=(212, 58, 52, 255))
    db.ellipse([24, 18, 48, 32], fill=(252, 118, 94, 255))
    for hx, hy, tx, ty in [(24, 15, 16, 4), (40, 12, 40, 3), (55, 16, 66, 7), (62, 31, 76, 31)]:
        db.line([hx, hy, tx, ty], fill=(196, 212, 236, 255), width=4)
    db.ellipse([41, 26, 57, 40], fill=(255, 168, 52, 255))
    db.ellipse([45, 29, 53, 37], fill=(255, 246, 182, 255))
    finalize_pixel_sprite(bm, 92, 76, weather=True).save(os.path.join(OUT_DIR, "enemy_crawler.png"))

    # 4. Bunker B-07 Heavy Security Guardian Mech (126x114 -> 146x132 facing RIGHT)
    gd = Image.new("RGBA", (126, 114), (0, 0, 0, 0))
    dg = ImageDraw.Draw(gd)
    # Armored Hydraulic Legs & Knee Pistons
    grad_poly(gd, [(30, 68), (52, 68), (50, 104), (28, 104)], (138, 164, 198), (48, 62, 86), (198, 220, 248))
    grad_poly(gd, [(66, 68), (88, 68), (90, 104), (68, 104)], (138, 164, 198), (48, 62, 86), (198, 220, 248))
    grad_poly(gd, [(25, 98), (57, 98), (60, 109), (23, 109)], (126, 142, 168), (42, 48, 64))
    grad_poly(gd, [(63, 98), (95, 98), (98, 109), (61, 109)], (126, 142, 168), (42, 48, 64))

    # Hulking Sloped Mecha Torso, Shoulder Armor & Hazard Stripes
    grad_poly(
        gd,
        [(22, 26), (38, 16), (86, 16), (96, 32), (92, 72), (24, 72)],
        (124, 162, 206),
        (44, 64, 94),
        (196, 226, 255),
    )
    grad_poly(gd, [(12, 16), (40, 14), (42, 42), (14, 44)], (242, 194, 78), (126, 88, 34), (255, 232, 142))
    for sx in (18, 28):
        dg.polygon([(sx, 34), (sx + 5, 34), (sx + 2, 42), (sx - 3, 42)], fill=(32, 28, 34, 255))

    # Glowing Cyan Arc-Reactor Chest + Crimson Combat Visor
    dg.ellipse([50, 38, 72, 60], fill=(32, 118, 158, 255))
    dg.ellipse([54, 42, 68, 56], fill=(92, 238, 255, 255))
    dg.ellipse([58, 46, 64, 52], fill=(235, 255, 255, 255))
    dg.rectangle([42, 23, 82, 32], fill=(20, 20, 32, 255))
    dg.rectangle([52, 25, 79, 30], fill=(255, 58, 52, 255))
    dg.line([56, 26, 74, 26], fill=(255, 196, 178, 255))

    # Right-Arm Heavy Plasma Siege Cannon
    grad_poly(gd, [(78, 36), (120, 36), (120, 54), (78, 54)], (172, 192, 222), (58, 70, 92), (232, 242, 255))
    dg.rectangle([114, 39, 121, 51], fill=(98, 242, 255, 255))
    finalize_pixel_sprite(gd, 146, 132, weather=True).save(os.path.join(OUT_DIR, "enemy_guardian.png"))


def build_preview_contact_sheet():
    sheet = Image.new("RGBA", (960, 540), (24, 26, 36, 255))
    bg = Image.open(os.path.join(OUT_DIR, "bg_desert.png")).convert("RGBA")
    sheet.paste(bg, (0, 0))

    items = [
        ("boss_kronos.png", 28, 178),
        ("enemy_scorpion.png", 312, 258),
        ("enemy_guardian.png", 442, 224),
        ("tank_cannon_heavy.png", 632, 246),
        ("tank_hull.png", 680, 222),
        ("tank_vulcan.png", 662, 286),
        ("tank_se_pod.png", 772, 216),
        ("char_kain.png", 580, 412),
        ("char_lin.png", 720, 414),
        ("char_bolt.png", 836, 444),
    ]
    for fname, x, y in items:
        sp = Image.open(os.path.join(OUT_DIR, fname)).convert("RGBA")
        sheet.alpha_composite(sp, (x, y))

    sheet.save(os.path.join(OUT_DIR, "_preview_sheet.png"))


if __name__ == "__main__":
    process_backgrounds()
    extract_chroma_green(KAIN_SRC, 108, "char_kain.png")
    build_lin_sprite()
    build_bolt_sprite()
    build_modular_tank_sprites()
    build_boss_kronos()
    build_wasteland_enemies()
    build_preview_contact_sheet()
    print("ALL_HD_ASSETS_V2_OK")
