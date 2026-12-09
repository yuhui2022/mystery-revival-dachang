"""
High-Detail Pixel-Buffer Vehicle & Modular Turret Renderer (Metal Max 2R / Metal Slug style).
Uses 4x4 Bayer ordered dithering, per-panel bevel lighting, selective dark outlines (selout),
individual caterpillar tread links, lugged rubber tires, riveted ERA blocks, and composites
real neural ghost silhouettes inside haunted transit windows.
Outputs to assets/concepts/hd_veh_*.png and _hd_vehicles_qa.png for visual inspection first.
"""

from pathlib import Path
import math
import numpy as np
from PIL import Image, ImageOps

OUT_DIR = Path(r"d:\Antigravity\iron-horizon\assets\concepts")
OUT_DIR.mkdir(parents=True, exist_ok=True)

BAYER_4 = (
    np.array(
        [
            [0, 8, 2, 10],
            [12, 4, 14, 6],
            [3, 11, 1, 9],
            [15, 7, 13, 5],
        ],
        dtype=np.float32,
    )
    / 16.0
)

# Hand-tuned 32-bit arcade pixel-art color ramps (darkest shadow -> brightest specular)
RAMP_GOLD = [
    (42, 28, 12),
    (78, 52, 18),
    (124, 86, 26),
    (172, 126, 38),
    (216, 168, 56),
    (246, 208, 92),
    (255, 240, 158),
]

RAMP_STEEL = [
    (18, 20, 28),
    (34, 38, 50),
    (54, 61, 78),
    (80, 90, 112),
    (114, 126, 150),
    (158, 172, 196),
]

RAMP_CRIMSON = [
    (36, 10, 16),
    (68, 16, 24),
    (108, 24, 34),
    (152, 34, 44),
    (196, 52, 60),
    (236, 88, 88),
]

RAMP_CYAN_BUS = [
    (18, 28, 32),
    (30, 48, 54),
    (46, 72, 78),
    (66, 98, 104),
    (92, 128, 132),
    (128, 164, 166),
]

RAMP_OCHRE_BUS = [
    (44, 30, 14),
    (76, 52, 22),
    (114, 80, 30),
    (152, 110, 42),
    (188, 142, 60),
    (220, 176, 88),
]

RAMP_RUST_IRON = [
    (26, 16, 16),
    (52, 28, 24),
    (86, 44, 34),
    (122, 62, 44),
    (158, 86, 58),
    (194, 118, 82),
]

RAMP_GLASS = [
    (12, 16, 24),
    (20, 28, 40),
    (32, 46, 62),
    (52, 74, 94),
    (84, 114, 136),
]


class PixelCanvas:
    def __init__(self, w: int, h: int):
        self.w = w
        self.h = h
        self.buf = np.zeros((h, w, 4), dtype=np.uint8)

    def set_px(self, x: int, y: int, rgba: tuple[int, int, int, int] | tuple[int, int, int]):
        if 0 <= x < self.w and 0 <= y < self.h:
            if len(rgba) == 3:
                self.buf[y, x] = (rgba[0], rgba[1], rgba[2], 255)
            else:
                # Alpha blend if partial
                a = rgba[3] / 255.0
                if a >= 0.99:
                    self.buf[y, x] = rgba
                elif a > 0.01:
                    dst = self.buf[y, x].astype(np.float32)
                    out_a = a + (dst[3] / 255.0) * (1.0 - a)
                    if out_a > 0:
                        rgb = (np.array(rgba[:3], dtype=np.float32) * a + dst[:3] * (dst[3] / 255.0) * (1.0 - a)) / out_a
                        self.buf[y, x] = (int(rgb[0]), int(rgb[1]), int(rgb[2]), int(out_a * 255))

    def sample_ramp(self, ramp: list[tuple[int, int, int]], level: float, x: int, y: int) -> tuple[int, int, int]:
        """Dithered ramp lookup for level in [0.0, 1.0]."""
        lv = max(0.0, min(0.999, level)) * (len(ramp) - 1)
        idx = int(math.floor(lv))
        frac = lv - idx
        if idx >= len(ramp) - 1:
            return ramp[-1]
        if frac > BAYER_4[y % 4, x % 4]:
            return ramp[idx + 1]
        return ramp[idx]

    def fill_poly_shaded(
        self,
        pts: list[tuple[float, float]],
        ramp: list[tuple[int, int, int]],
        light_fn,
        outline: bool = True,
        bevel: bool = True,
    ):
        """Rasterizes a polygon with per-pixel custom lighting, bevels, and crisp dark 1px outline."""
        xs = [p[0] for p in pts]
        ys = [p[1] for p in pts]
        x0 = max(0, int(math.floor(min(xs))) - 1)
        x1 = min(self.w - 1, int(math.ceil(max(xs))) + 1)
        y0 = max(0, int(math.floor(min(ys))) - 1)
        y1 = min(self.h - 1, int(math.ceil(max(ys))) + 1)

        mask = np.zeros((y1 - y0 + 1, x1 - x0 + 1), dtype=bool)
        n = len(pts)
        for py in range(y0, y1 + 1):
            cy = py + 0.5
            inter = []
            for i in range(n):
                ax, ay = pts[i]
                bx, by = pts[(i + 1) % n]
                if (ay <= cy < by) or (by <= cy < ay):
                    ix = ax + (cy - ay) * (bx - ax) / (by - ay)
                    inter.append(ix)
            inter.sort()
            for k in range(0, len(inter) - 1, 2):
                sx = max(x0, int(math.ceil(inter[k] - 0.5)))
                ex = min(x1, int(math.floor(inter[k + 1] - 0.5)))
                if sx <= ex:
                    mask[py - y0, sx - x0 : ex - x0 + 1] = True

        mh, mw = mask.shape
        for ly in range(mh):
            for lx in range(mw):
                if not mask[ly, lx]:
                    continue
                gx, gy = x0 + lx, y0 + ly
                up_in = ly > 0 and mask[ly - 1, lx]
                dn_in = ly < mh - 1 and mask[ly + 1, lx]
                lf_in = lx > 0 and mask[ly, lx - 1]
                rt_in = lx < mw - 1 and mask[ly, lx + 1]
                is_edge = not (up_in and dn_in and lf_in and rt_in)

                if outline and is_edge:
                    # Selective outline (selout): slightly lighter dark outline on top-left lit edges
                    if (not up_in or not lf_in) and dn_in:
                        c0 = ramp[0]
                        self.set_px(gx, gy, (max(10, c0[0] // 2), max(10, c0[1] // 2), max(14, c0[2] // 2)))
                    else:
                        self.set_px(gx, gy, (14, 15, 22))
                    continue

                lv = light_fn(gx, gy)
                if bevel:
                    # 1px inner specular highlight along top/left interior boundary, shadow along bottom/right
                    up2 = ly > 1 and mask[ly - 2, lx]
                    lf2 = lx > 1 and mask[ly, lx - 2]
                    dn2 = ly < mh - 2 and mask[ly + 2, lx]
                    rt2 = lx < mw - 2 and mask[ly, lx + 2]
                    if not up2 or not lf2:
                        lv += 0.20
                    elif not dn2 or not rt2:
                        lv -= 0.16

                self.set_px(gx, gy, self.sample_ramp(ramp, lv, gx, gy))

    def draw_line(self, x0: int, y0: int, x1: int, y1: int, color: tuple[int, int, int]):
        dx = abs(x1 - x0)
        dy = -abs(y1 - y0)
        sx = 1 if x0 < x1 else -1
        sy = 1 if y0 < y1 else -1
        err = dx + dy
        x, y = x0, y0
        while True:
            self.set_px(x, y, color)
            if x == x1 and y == y1:
                break
            e2 = 2 * err
            if e2 >= dy:
                err += dy
                x += sx
            if e2 <= dx:
                err += dx
                y += sy

    def draw_rivet(self, x: int, y: int, hi=(255, 236, 150), sh=(42, 28, 14)):
        self.set_px(x, y, hi)
        self.set_px(x, y + 1, sh)

    def draw_wheel(
        self,
        cx: int,
        cy: int,
        r_tire: int,
        r_rim: int,
        rim_ramp: list[tuple[int, int, int]],
        lugs: int = 6,
    ):
        for py in range(cy - r_tire - 1, cy + r_tire + 2):
            for px in range(cx - r_tire - 1, cx + r_tire + 2):
                dx = px - cx
                dy = py - cy
                dist = math.hypot(dx, dy)
                if dist > r_tire + 0.4:
                    continue
                ang = math.atan2(dy, dx)
                if dist > r_tire - 1.1:
                    # Outer tire tread lugs
                    notched = (int((ang + math.pi) / (2 * math.pi) * (lugs * 2.5)) % 2) == 0
                    self.set_px(px, py, (12, 13, 18) if notched else (24, 26, 34))
                elif dist > r_rim + 0.8:
                    # Rubber sidewall with top-left sheen
                    lv = 0.35 - (dy / r_tire) * 0.25 - (dx / r_tire) * 0.12
                    self.set_px(px, py, self.sample_ramp(RAMP_STEEL[:4], lv, px, py))
                elif dist > r_rim - 0.5:
                    self.set_px(px, py, (16, 18, 24))
                elif dist > 3.2:
                    # Metallic rim + bolt ring
                    bolt = abs(dist - (r_rim * 0.62)) < 0.85 and (
                        int(((ang + math.pi) / (2 * math.pi)) * lugs * 2) % 2 == 0
                    )
                    if bolt:
                        self.set_px(px, py, (28, 22, 16))
                    else:
                        lv = 0.58 - (dy / r_rim) * 0.30 - (dx / r_rim) * 0.15
                        self.set_px(px, py, self.sample_ramp(rim_ramp, lv, px, py))
                else:
                    # Center axle cap
                    lv = 0.72 - dy * 0.12
                    self.set_px(px, py, self.sample_ramp(rim_ramp, lv, px, py))

    def paste_ghost_silhouette(self, ghost_img: Image.Image, dst_x: int, dst_y: int, target_h: int, tint=(18, 26, 34), eye_col=(255, 48, 62)):
        s = target_h / ghost_img.height
        nw = max(1, int(round(ghost_img.width * s)))
        nh = max(1, int(round(ghost_img.height * s)))
        sm = ghost_img.resize((nw, nh), Image.Resampling.NEAREST)
        arr = np.array(sm)
        for yy in range(nh):
            for xx in range(nw):
                if arr[yy, xx, 3] > 90:
                    lum = int(arr[yy, xx, 0]) + int(arr[yy, xx, 1]) + int(arr[yy, xx, 2])
                    c = (tint[0] + lum // 28, tint[1] + lum // 24, tint[2] + lum // 22, 215)
                    self.set_px(dst_x + xx, dst_y + yy, c)
        # Glowing eerie red eye pixel inside window
        self.set_px(dst_x + nw // 3, dst_y + nh // 4, (*eye_col, 240))

    def to_image(self) -> Image.Image:
        return Image.fromarray(self.buf, mode="RGBA")


def build_gold_tank() -> Image.Image:
    """24K Gold-Plated Special-Ops Tank Hull (232x136, facing LEFT)."""
    cv = PixelCanvas(232, 136)

    # 1. Dark recessed suspension shadow bay behind treads
    cv.fill_poly_shaded(
        [(24, 86), (208, 86), (202, 124), (30, 124)],
        RAMP_STEEL[:4],
        lambda x, y: 0.18 + (105 - y) * 0.008,
        outline=True,
        bevel=False,
    )

    # 2. Continuous caterpillar track belt (links around sprockets & 5 road wheels)
    track_pts = [(16, 92), (214, 92), (218, 102), (204, 126), (28, 126), (13, 103)]
    # Outer track belt ring
    for x in range(15, 216):
        # Top return track hidden under skirt, bottom track teeth visible
        if 26 <= x <= 204:
            tooth = ((x // 3) % 2) == 0
            cv.set_px(x, 125, (14, 15, 22))
            cv.set_px(x, 126, (186, 142, 46) if tooth else (28, 30, 40))
            if tooth:
                cv.set_px(x, 127, (14, 15, 22))
            cv.set_px(x, 123, (64, 70, 88))
            cv.set_px(x, 124, (38, 42, 54))

    # Left drive sprocket + Right idler + 5 dual golden road wheels
    cv.draw_wheel(25, 102, 11, 7, RAMP_GOLD, lugs=8)
    cv.draw_wheel(205, 102, 10, 6, RAMP_GOLD, lugs=8)
    for wx in [52, 82, 112, 142, 172]:
        # Suspension bogie strut
        cv.draw_line(wx - 4, 90, wx, 108, (46, 52, 68))
        cv.draw_line(wx + 4, 90, wx, 108, (28, 32, 44))
        cv.draw_wheel(wx, 110, 13, 8, RAMP_GOLD, lugs=6)

    # 3. Rear Twin Exhaust Pipes & External Reserve Drum (Right side)
    cv.fill_poly_shaded(
        [(194, 42), (206, 40), (209, 68), (195, 68)],
        RAMP_STEEL,
        lambda x, y: 0.55 - (x - 194) * 0.03,
    )
    cv.fill_poly_shaded(
        [(205, 46), (215, 44), (218, 70), (206, 70)],
        RAMP_STEEL,
        lambda x, y: 0.48 - (x - 205) * 0.03,
    )
    # Armored fuel drum on rear right
    cv.fill_poly_shaded(
        [(204, 62), (225, 62), (227, 84), (204, 84)],
        RAMP_CRIMSON,
        lambda x, y: 0.68 - abs(y - 71) * 0.035,
    )
    for sx in [210, 219]:
        cv.draw_line(sx, 63, sx, 83, (236, 194, 76))

    # 4. Main Sloped 24K Gold Hull + Glacis + Engine Deck
    hull_pts = [
        (12, 82),   # Front nose tip (left)
        (38, 60),   # Upper glacis slope
        (188, 58),  # Hull deck
        (214, 68),  # Rear slope
        (218, 92),  # Rear fender
        (196, 96),
        (34, 96),
        (14, 92),
    ]
    cv.fill_poly_shaded(
        hull_pts,
        RAMP_GOLD,
        lambda x, y: 0.78 - (y - 58) * 0.013 - max(0, x - 155) * 0.004,
    )

    # Heavy Front Dozer / Ramming Bullbar Blade on left nose
    cv.fill_poly_shaded(
        [(4, 78), (15, 72), (18, 98), (7, 101), (3, 90)],
        RAMP_STEEL,
        lambda x, y: 0.66 - (y - 72) * 0.016,
    )
    # Hazard stripes on bullbar
    for hy in range(78, 97, 5):
        cv.draw_line(6, hy, 14, hy - 2, (236, 184, 52))

    # Bolted ERA Reactive Gold Armor Side Skirt Modules + Crimson Special-Ops Stripe
    for bx in range(38, 186, 25):
        cv.fill_poly_shaded(
            [(bx, 70), (bx + 23, 70), (bx + 21, 95), (bx - 2, 95)],
            RAMP_GOLD,
            lambda x, y, bx0=bx: 0.74 - (y - 70) * 0.016 + (12 - abs((x - bx0) - 11)) * 0.006,
        )
        # Crimson stripe across ERA blocks
        cv.fill_poly_shaded(
            [(bx + 1, 78), (bx + 21, 78), (bx + 20, 85), (bx, 85)],
            RAMP_CRIMSON,
            lambda x, y: 0.68 - (y - 78) * 0.04,
            outline=False,
            bevel=False,
        )
        cv.draw_rivet(bx + 3, 73)
        cv.draw_rivet(bx + 19, 73)
        cv.draw_rivet(bx + 2, 91)
        cv.draw_rivet(bx + 18, 91)

    # Engine radiator louvers on rear hull
    for lx in range(168, 198, 4):
        cv.draw_line(lx, 63, lx - 2, 68, (28, 22, 14))

    # Armored Front Headlight (left glacis)
    cv.fill_poly_shaded([(24, 65), (33, 65), (33, 72), (24, 72)], RAMP_STEEL, lambda x, y: 0.5)
    cv.set_px(26, 67, (255, 248, 190))
    cv.set_px(27, 67, (255, 248, 190))
    cv.set_px(26, 68, (255, 215, 110))

    # 5. Low-Profile Angled 24K Gold Turret (x: 56..172, y: 24..60)
    turret_pts = [
        (56, 48),   # Left gun mantlet nose
        (76, 28),   # Sloped front turret cheek
        (152, 26),  # Turret roof
        (174, 36),  # Rear bustle rack
        (170, 58),  # Turret base rear
        (60, 59),   # Turret base front
    ]
    cv.fill_poly_shaded(
        turret_pts,
        RAMP_GOLD,
        lambda x, y: 0.84 - (y - 26) * 0.015 - max(0, x - 135) * 0.006,
    )
    # Turret panel seam + cheek armor plate
    cv.draw_line(86, 30, 80, 56, (52, 34, 14))
    cv.draw_line(87, 30, 81, 56, (250, 222, 120))
    cv.draw_line(142, 28, 146, 56, (52, 34, 14))

    # Crimson Ghost-Eye armored optic visor on turret front cheek
    cv.fill_poly_shaded(
        [(72, 37), (85, 37), (84, 44), (70, 44)],
        RAMP_CRIMSON,
        lambda x, y: 0.82 - (y - 37) * 0.06,
    )
    cv.set_px(75, 39, (255, 190, 190))
    cv.set_px(76, 39, (255, 120, 120))

    # Gun mantlet collar on left side of turret (socket for main cannon!)
    cv.fill_poly_shaded(
        [(48, 34), (62, 32), (62, 52), (48, 50)],
        RAMP_STEEL,
        lambda x, y: 0.65 - abs(y - 41) * 0.035,
    )

    # Commander's cupola hatch + whip antenna on turret roof
    cv.fill_poly_shaded(
        [(106, 18), (134, 18), (138, 27), (102, 27)],
        RAMP_GOLD,
        lambda x, y: 0.80 - (y - 18) * 0.03,
    )
    cv.draw_line(158, 28, 166, 4, (74, 82, 102))
    cv.set_px(166, 4, (255, 64, 72))

    return cv.to_image()


def build_ghost_bus(elder_img: Image.Image, shadow_img: Image.Image) -> Image.Image:
    """Supernatural Ghost Bus 4444 (242x138, facing LEFT)."""
    cv = PixelCanvas(242, 138)

    # 1. Underbody dark chassis frame & air tanks
    cv.fill_poly_shaded(
        [(20, 102), (226, 102), (222, 114), (24, 114)],
        RAMP_STEEL[:4],
        lambda x, y: 0.22,
    )

    # 2. Main Vintage Coach Body (Upper青黑色 cyan-slate + Lower weathered ochre)
    upper_pts = [
        (14, 62),   # Front windshield nose
        (22, 30),   # Rounded front roof brow
        (226, 30),  # Long flat transit roof
        (232, 38),  # Rear corner
        (232, 78),
        (12, 78),
    ]
    cv.fill_poly_shaded(
        upper_pts,
        RAMP_CYAN_BUS,
        lambda x, y: 0.74 - (y - 30) * 0.011 - (((x * 7 + y * 3) % 19 == 0) * 0.12),
    )

    lower_pts = [
        (10, 76),
        (233, 76),
        (233, 108),
        (10, 108),
    ]
    cv.fill_poly_shaded(
        lower_pts,
        RAMP_OCHRE_BUS,
        lambda x, y: 0.72 - (y - 76) * 0.015 - (((x * 11) % 23 == 0) * 0.14),
    )

    # Tarnished brass & crimson waist trim strip
    cv.fill_poly_shaded(
        [(11, 74), (232, 74), (232, 79), (11, 79)],
        RAMP_CRIMSON,
        lambda x, y: 0.65 - (y - 74) * 0.07,
        outline=False,
    )
    cv.draw_line(12, 74, 231, 74, (226, 184, 86))

    # Roof AC / Curse Containment Pod + Roof Rail
    cv.fill_poly_shaded(
        [(74, 21), (138, 21), (144, 30), (68, 30)],
        RAMP_CYAN_BUS,
        lambda x, y: 0.76 - (y - 21) * 0.03,
    )
    for vx in range(82, 132, 6):
        cv.draw_line(vx, 24, vx, 28, (22, 32, 38))

    # 3. Glowing Red "4444" Destination LED Matrix above front-left brow
    cv.fill_poly_shaded([(20, 33), (52, 33), (52, 43), (20, 43)], RAMP_STEEL[:2], lambda x, y: 0.1)
    # Crisp pixel "4" x 4 in glowing red LEDs
    digit_4 = [(0, 0), (0, 1), (0, 2), (2, 0), (2, 1), (2, 2), (1, 2), (2, 3), (2, 4)]
    for di in range(4):
        ox = 24 + di * 6
        oy = 36
        for dx, dy in digit_4:
            cv.set_px(ox + dx, oy + dy, (255, 52, 62))

    # 4. Sloped Front Windshield + Side Mirror + Eerie Yellow Headlight
    cv.fill_poly_shaded(
        [(14, 62), (20, 45), (34, 45), (34, 71), (14, 71)],
        RAMP_GLASS,
        lambda x, y: 0.55 - (y - 45) * 0.015,
    )
    # Side rearview mirror extending left
    cv.draw_line(18, 47, 7, 49, (36, 40, 52))
    cv.fill_poly_shaded([(5, 48), (9, 48), (9, 57), (5, 57)], RAMP_STEEL, lambda x, y: 0.6)
    # Eerie pale-yellow bus headlight & bumper on left
    cv.fill_poly_shaded([(6, 96), (22, 96), (22, 108), (6, 108)], RAMP_STEEL, lambda x, y: 0.5)
    cv.fill_poly_shaded([(10, 84), (18, 84), (18, 92), (10, 92)], RAMP_GOLD, lambda x, y: 0.92, outline=True)

    # 5. Folding Accordion Front Boarding Door & Rear Exit Door (Counted seats/doors lore!)
    for door_x in [38, 152]:
        cv.fill_poly_shaded(
            [(door_x, 45), (door_x + 22, 45), (door_x + 22, 104), (door_x, 104)],
            RAMP_STEEL[:5],
            lambda x, y, dx0=door_x: 0.45 + (((x - dx0) % 11 == 0) * 0.2),
        )
        cv.draw_line(door_x + 11, 46, door_x + 11, 103, (14, 16, 22))
        # Narrow door glass panes
        for pane_x in [door_x + 3, door_x + 13]:
            cv.fill_poly_shaded(
                [(pane_x, 49), (pane_x + 6, 49), (pane_x + 6, 72), (pane_x, 72)],
                RAMP_GLASS,
                lambda x, y: 0.42,
                outline=False,
            )

    # 6. Dark Tinted Passenger Windows + Real Haunted Ghost Silhouettes Inside!
    win_specs = [(66, 38), (108, 38), (180, 42)]
    for idx, (wx, ww) in enumerate(win_specs):
        cv.fill_poly_shaded(
            [(wx, 45), (wx + ww, 45), (wx + ww, 71), (wx, 71)],
            RAMP_GLASS,
            lambda x, y: 0.35 - (y - 45) * 0.01,
        )
        # Upper sliding transom bar
        cv.draw_line(wx + 1, 52, wx + ww - 1, 52, (74, 96, 104))

        if idx == 0:
            cv.paste_ghost_silhouette(elder_img, wx + 10, 48, 22)
        elif idx == 2:
            cv.paste_ghost_silhouette(shadow_img, wx + 12, 47, 23)

        # Diagonal glass reflection streak
        cv.draw_line(wx + 5, 68, wx + 15, 48, (94, 128, 146))

    # Panel rivets & vertical body seams
    for sx in [63, 105, 149, 177, 224]:
        cv.draw_line(sx, 79, sx, 106, (48, 34, 16))
        cv.draw_rivet(sx + 2, 81)
        cv.draw_rivet(sx + 2, 103)

    # 7. Dark Wheel Wells + Heavy Transit Tires (Single Front, Dual Rear Axle!)
    for well_x, well_r in [(56, 19), (182, 18), (214, 18)]:
        for py in range(90, 114):
            for px in range(well_x - well_r, well_x + well_r + 1):
                if math.hypot(px - well_x, py - 110) <= well_r:
                    cv.set_px(px, py, (12, 14, 20))

    cv.draw_wheel(56, 112, 16, 9, RAMP_OCHRE_BUS, lugs=8)
    cv.draw_wheel(182, 112, 16, 9, RAMP_OCHRE_BUS, lugs=8)
    cv.draw_wheel(214, 112, 16, 9, RAMP_OCHRE_BUS, lugs=8)

    return cv.to_image()


def build_ghost_taxi(elder_img: Image.Image) -> Image.Image:
    """Haunted Vintage Retro Sedan Taxi (230x132, facing LEFT)."""
    cv = PixelCanvas(230, 132)

    # 1. Haunted Glowing Red Roof "TAXI" Lamp Box on Brass Bracket
    cv.fill_poly_shaded(
        [(98, 26), (132, 26), (136, 38), (94, 38)],
        RAMP_CRIMSON,
        lambda x, y: 0.90 - (y - 26) * 0.035,
    )
    # Glowing pale-amber center strip on taxi sign
    for tx in range(104, 127, 4):
        cv.set_px(tx, 31, (255, 228, 160))
        cv.set_px(tx + 1, 31, (255, 190, 120))
        cv.set_px(tx, 32, (255, 170, 100))

    # 2. Classic 90s Santana-style Boxy Sedan Greenhouse (Roof + Pillars + Brass Drip Rail)
    cabin_pts = [
        (58, 68),   # Base of raked windshield (A-pillar)
        (78, 38),   # Front roof corner
        (158, 38),  # Flat sedan roof
        (182, 68),  # Angled C-pillar
    ]
    cv.fill_poly_shaded(
        cabin_pts,
        RAMP_CRIMSON,
        lambda x, y: 0.78 - (y - 38) * 0.012,
    )

    # Front & Rear Side Windows (Dark Tinted + Brass Frames + Ghost Driver Silhouette!)
    cv.fill_poly_shaded(
        [(64, 67), (81, 43), (116, 43), (116, 67)],
        RAMP_GLASS,
        lambda x, y: 0.42 - (y - 43) * 0.01,
    )
    cv.paste_ghost_silhouette(elder_img, 84, 46, 20)
    cv.draw_line(72, 65, 84, 46, (98, 132, 152))

    cv.fill_poly_shaded(
        [(122, 67), (122, 43), (154, 43), (173, 67)],
        RAMP_GLASS,
        lambda x, y: 0.36 - (y - 43) * 0.01,
    )
    cv.draw_line(130, 65, 142, 46, (88, 118, 138))

    # Brass roof drip-molding highlight
    cv.draw_line(78, 39, 158, 39, (242, 198, 86))

    # 3. Main Sedan Lower Body (Wedge Hood Left + Doors + Boxy Trunk Right)
    body_pts = [
        (12, 82),   # Front nose grille top
        (20, 72),   # Hood tip
        (58, 67),   # Cowl / windshield base
        (182, 67),  # Trunk base
        (216, 70),  # Rear deck corner
        (220, 98),  # Rear valence
        (14, 102),  # Front valence / air dam
        (10, 92),
    ]
    cv.fill_poly_shaded(
        body_pts,
        RAMP_CRIMSON,
        lambda x, y: 0.80 - (y - 67) * 0.018 - (((x * 13 + y * 5) % 29 == 0) * 0.15),
    )

    # 24K Gold / Aged Brass Side Trim Molding + Checkered Taxi Belt
    cv.fill_poly_shaded(
        [(18, 84), (216, 82), (216, 88), (18, 90)],
        RAMP_GOLD,
        lambda x, y: 0.78 - (y - 82) * 0.05,
        outline=False,
    )
    for cx in range(66, 170, 6):
        if ((cx // 6) % 2) == 0:
            cv.set_px(cx, 85, (24, 18, 20))
            cv.set_px(cx + 1, 85, (24, 18, 20))

    # Door seams & brass door handles
    for dx in [62, 118, 168]:
        cv.draw_line(dx, 68, dx, 98, (32, 12, 18))
    for hx in [104, 154]:
        cv.fill_poly_shaded([(hx, 74), (hx + 8, 74), (hx + 8, 77), (hx, 77)], RAMP_GOLD, lambda x, y: 0.85, outline=False)

    # Front Amber Turn Signal + Eerie Headlight + Chrome Bumpers (Left & Right)
    cv.fill_poly_shaded([(12, 75), (23, 75), (23, 83), (12, 83)], RAMP_GOLD, lambda x, y: 0.92)
    cv.fill_poly_shaded([(6, 90), (24, 90), (24, 99), (6, 99)], RAMP_STEEL, lambda x, y: 0.68)
    cv.fill_poly_shaded([(208, 88), (224, 88), (224, 97), (208, 97)], RAMP_STEEL, lambda x, y: 0.62)
    # Rear crimson/amber tail-light block
    cv.fill_poly_shaded([(212, 72), (219, 72), (219, 82), (212, 82)], RAMP_CRIMSON, lambda x, y: 0.95)

    # 4. Sculpted Wheel Wells + Spoked Brass-Rimmed Tires
    for wx in [48, 178]:
        for py in range(86, 112):
            for px in range(wx - 19, wx + 20):
                if math.hypot(px - wx, py - 108) <= 19:
                    cv.set_px(px, py, (12, 13, 18))
        cv.draw_wheel(wx, 108, 16, 10, RAMP_GOLD, lugs=6)

    return cv.to_image()


def build_weapons() -> dict[str, Image.Image]:
    weapons: dict[str, Image.Image] = {}

    # 1. tank_cannon_std.png (108x30, 105mm Pure Gold AP Cannon pointing LEFT)
    c1 = PixelCanvas(108, 30)
    # Slotted Muzzle Brake on left tip
    c1.fill_poly_shaded([(2, 8), (16, 7), (16, 21), (2, 20)], RAMP_GOLD, lambda x, y: 0.85 - abs(y - 14) * 0.06)
    c1.set_px(6, 12, (24, 18, 12))
    c1.set_px(6, 13, (24, 18, 12))
    c1.set_px(11, 12, (24, 18, 12))
    c1.set_px(11, 13, (24, 18, 12))
    # Main rifled barrel + thermal fume extractor
    c1.fill_poly_shaded([(15, 10), (96, 10), (96, 18), (15, 18)], RAMP_GOLD, lambda x, y: 0.88 - abs(y - 13) * 0.08)
    c1.fill_poly_shaded([(42, 8), (62, 8), (62, 20), (42, 20)], RAMP_STEEL, lambda x, y: 0.72 - abs(y - 13) * 0.06)
    # Recoil recuperator cylinder under/over breech (right side)
    c1.fill_poly_shaded([(72, 5), (105, 5), (105, 23), (72, 23)], RAMP_GOLD, lambda x, y: 0.76 - abs(y - 13) * 0.05)
    weapons["tank_cannon_std.png"] = c1.to_image()

    # 2. tank_cannon_heavy.png (132x40, "5-Second Plan" Coffin-Nail Rail Cannon pointing LEFT)
    c2 = PixelCanvas(132, 40)
    # Giant Rusted Coffin Spike protruding from rail jaws on left!
    c2.fill_poly_shaded(
        [(2, 19), (38, 13), (88, 14), (88, 25), (38, 26)],
        RAMP_RUST_IRON,
        lambda x, y: 0.72 - abs(y - 19) * 0.07,
    )
    # Upper & Lower 24K Gold Electromagnetic Rail Clamps
    c2.fill_poly_shaded([(24, 6), (126, 6), (126, 15), (28, 15)], RAMP_GOLD, lambda x, y: 0.86 - (y - 6) * 0.06)
    c2.fill_poly_shaded([(28, 24), (126, 24), (126, 33), (24, 33)], RAMP_GOLD, lambda x, y: 0.72 - (y - 24) * 0.06)
    # Heavy Armored Breech Core & Crimson Containment Coils
    c2.fill_poly_shaded([(86, 4), (129, 4), (129, 35), (86, 35)], RAMP_STEEL, lambda x, y: 0.68 - abs(y - 19) * 0.03)
    for rx in [42, 58, 74, 98, 112]:
        c2.fill_poly_shaded([(rx, 8), (rx + 5, 8), (rx + 5, 31), (rx, 31)], RAMP_CRIMSON, lambda x, y: 0.85, outline=False)
    weapons["tank_cannon_heavy.png"] = c2.to_image()

    # 3. tank_vulcan.png (56x22, Golden 6-Barrel Rotary Gatling Sub-Gun pointing LEFT)
    c3 = PixelCanvas(56, 22)
    for by in [5, 9, 13]:
        c3.fill_poly_shaded([(2, by), (38, by), (38, by + 3), (2, by + 3)], RAMP_GOLD, lambda x, y: 0.82, outline=True, bevel=False)
    # Barrel clamp rings
    for cx in [8, 20, 30]:
        c3.fill_poly_shaded([(cx, 4), (cx + 4, 4), (cx + 4, 17), (cx, 17)], RAMP_STEEL, lambda x, y: 0.65, outline=False)
    # Rotary drive housing
    c3.fill_poly_shaded([(34, 3), (54, 3), (54, 19), (34, 19)], RAMP_GOLD, lambda x, y: 0.78 - abs(y - 10) * 0.05)
    weapons["tank_vulcan.png"] = c3.to_image()

    # 4. tank_se_pod.png (64x38, Red/White Ghost-Candle 6-Tube S-E Pod pointing LEFT)
    c4 = PixelCanvas(64, 38)
    # Hydraulic elevation strut at bottom
    c4.fill_poly_shaded([(24, 26), (46, 26), (50, 36), (20, 36)], RAMP_STEEL, lambda x, y: 0.55)
    # Armored pod box angled slightly left-up
    c4.fill_poly_shaded(
        [(6, 6), (56, 4), (60, 26), (8, 28)],
        RAMP_GOLD,
        lambda x, y: 0.82 - (y - 4) * 0.025,
    )
    c4.fill_poly_shaded([(12, 13), (54, 12), (55, 19), (12, 20)], RAMP_CRIMSON, lambda x, y: 0.75, outline=False)
    # Warhead tips peeking out on left face (Red & White Ghost Candles!)
    for ty, col in [(9, (245, 58, 68)), (15, (242, 244, 250)), (21, (245, 58, 68))]:
        c4.fill_poly_shaded([(1, ty), (9, ty), (9, ty + 4), (1, ty + 4)], RAMP_STEEL, lambda x, y: 0.4, outline=True, bevel=False)
        c4.set_px(2, ty + 1, col)
        c4.set_px(3, ty + 1, col)
        c4.set_px(2, ty + 2, col)
    weapons["tank_se_pod.png"] = c4.to_image()

    return weapons


def main():
    elder = Image.open(OUT_DIR / "hd_knocking_elder.png")
    shadow = Image.open(OUT_DIR / "hd_headless_shadow.png")

    tank = build_gold_tank()
    bus = build_ghost_bus(elder, shadow)
    taxi = build_ghost_taxi(elder)
    weapons = build_weapons()

    tank.save(OUT_DIR / "hd_veh_gold_tank.png")
    bus.save(OUT_DIR / "hd_veh_ghost_bus.png")
    taxi.save(OUT_DIR / "hd_veh_ghost_taxi.png")
    for k, im in weapons.items():
        im.save(OUT_DIR / f"hd_{k}")

    # Build QA Composite Sheet (showing both bare hulls AND fully armed vehicles with mounted cannons + S-E pods!)
    qa = Image.new("RGBA", (1120, 520), (22, 24, 34, 255))
    arr = np.array(qa)
    for y in range(0, 520, 16):
        for x in range(0, 1120, 16):
            if ((x // 16) + (y // 16)) % 2 == 0:
                arr[y : y + 16, x : x + 16] = (32, 36, 48, 255) if y < 280 else (210, 216, 226, 255)
            else:
                arr[y : y + 16, x : x + 16] = (20, 22, 30, 255) if y < 280 else (184, 190, 202, 255)
    qa = Image.fromarray(arr, mode="RGBA")

    # Assemble fully-equipped previews (2x zoomed crisp nearest-neighbor)
    configs = [
        ("gold_tank", tank, weapons["tank_cannon_heavy.png"], (-56, 20), weapons["tank_vulcan.png"], (-24, 66), weapons["tank_se_pod.png"], (108, -10)),
        ("ghost_bus", bus, weapons["tank_cannon_std.png"], (-24, 6), weapons["tank_vulcan.png"], (-26, 76), weapons["tank_se_pod.png"], (144, -10)),
        ("ghost_taxi", taxi, weapons["tank_cannon_std.png"], (2, 16), weapons["tank_vulcan.png"], (-22, 68), weapons["tank_se_pod.png"], (132, 4)),
    ]

    for idx, (name, hull, main_g, m_off, vulc, v_off, se, s_off) in enumerate(configs):
        comp = Image.new("RGBA", (320, 170), (0, 0, 0, 0))
        ox, oy = 74, 24
        comp.alpha_composite(main_g, (ox + m_off[0], oy + m_off[1]))
        comp.alpha_composite(hull, (ox, oy))
        comp.alpha_composite(vulc, (ox + v_off[0], oy + v_off[1]))
        comp.alpha_composite(se, (ox + s_off[0], oy + s_off[1]))

        # Top row: Dark checkerboard (1.15x)
        qa.alpha_composite(comp, (20 + idx * 365, 55))
        # Bottom row: Light checkerboard bare hull + parts
        qa.alpha_composite(hull, (75 + idx * 365, 330))

    # Also show the 4 individual weapons along the top-left/bottom
    wx = 40
    for k, im in weapons.items():
        qa.alpha_composite(im, (wx, 12))
        wx += im.width + 45

    qa_path = OUT_DIR / "_hd_vehicles_qa.png"
    qa.save(qa_path)
    print("Saved vehicle QA sheet:", qa_path)


if __name__ == "__main__":
    main()
