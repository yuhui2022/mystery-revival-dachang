"""
Packages and installs all HD Character, Ghost, Overworld Chibi (Party + NPCs),
and Supernatural Vehicle + Turret Weapon sprites into d:/Antigravity/iron-horizon/assets/.
"""

from pathlib import Path
import shutil
import numpy as np
from scipy import ndimage
from PIL import Image

CONCEPTS = Path(r"d:\Antigravity\iron-horizon\assets\concepts")
ASSETS = Path(r"d:\Antigravity\iron-horizon\assets")


def crisp_downsample(img: Image.Image, target_h: int) -> Image.Image:
    """
    Downsamples high-res pixel art to combat resolution while preserving crisp alpha edges
    and dark 1px pixel-art silhouette continuity (zero blurry semi-transparent fringes).
    """
    scale = target_h / img.height
    nw = max(1, int(round(img.width * scale)))
    nh = max(1, int(round(img.height * scale)))

    # Premultiplied-safe box resample for rich interior pixel shading, then crisp alpha snap
    arr = np.array(img).astype(np.float32)
    alpha = arr[:, :, 3:4] / 255.0
    premul = np.concatenate([arr[:, :, :3] * alpha, arr[:, :, 3:4]], axis=-1)
    pre_im = Image.fromarray(np.clip(premul, 0, 255).astype(np.uint8), mode="RGBA")
    sm = np.array(pre_im.resize((nw, nh), Image.Resampling.BOX)).astype(np.float32)

    sm_a = sm[:, :, 3:4]
    safe_a = np.where(sm_a > 4.0, sm_a / 255.0, 1.0)
    rgb = np.clip(sm[:, :, :3] / safe_a, 0, 255)

    # Crisp pixel-art alpha threshold (preserve faint mist at >=55, snap solid body to 255)
    out_a = np.where(sm_a[:, :, 0] < 52, 0, np.where(sm_a[:, :, 0] < 135, 185, 255)).astype(np.uint8)

    # Ensure dark 1px selective outline around solid silhouette so sprites pop on any background
    solid = out_a == 255
    eroded = ndimage.binary_erosion(solid, iterations=1)
    perimeter = solid & (~eroded)

    r = rgb[:, :, 0].astype(np.uint8)
    g = rgb[:, :, 1].astype(np.uint8)
    b = rgb[:, :, 2].astype(np.uint8)

    # Darken outer 1px perimeter subtly where edge had bright background bleed
    r = np.where(perimeter, (r.astype(np.int32) * 45) // 100, r).astype(np.uint8)
    g = np.where(perimeter, (g.astype(np.int32) * 45) // 100, g).astype(np.uint8)
    b = np.where(perimeter, (b.astype(np.int32) * 48) // 100, b).astype(np.uint8)

    return Image.fromarray(np.stack([r, g, b, out_a], axis=-1), mode="RGBA")


def build_haunted_mirror_enemy(thrall_img: Image.Image) -> Image.Image:
    """
    Builds '民国鬼镜诡影' (enemy_crawler.png, ~106x134):
    An ornate antique Republic-era brass & dark rosewood standing mirror with an eerie
    cyan-tinted ghostly figure reaching out from inside the mirror glass!
    """
    w, h = 106, 134
    buf = np.zeros((h, w, 4), dtype=np.uint8)

    # Carved rosewood pedestal legs at bottom
    for y in range(108, 128):
        for x in range(18, 88):
            if (20 <= x <= 30) or (76 <= x <= 86) or (112 <= y <= 118):
                edge = x in (18, 30, 76, 87) or y in (108, 118, 127)
                buf[y, x] = (16, 12, 16, 255) if edge else (64, 34, 32, 255)

    # Oval antique mirror frame (x center 53, y center 62, rx=34, ry=48)
    cx, cy = 53, 62
    for y in range(8, 116):
        for x in range(14, 92):
            nx = (x - cx) / 34.0
            ny = (y - cy) / 48.0
            d = nx * nx + ny * ny
            if d <= 1.04:
                if d > 0.90:
                    buf[y, x] = (18, 14, 18, 255)
                elif d > 0.74:
                    # Tarnished Republic-era aged brass & rosewood frame with specular ridge
                    bevel = -nx * 0.3 - ny * 0.3
                    lv = max(0.2, min(1.0, 0.62 + bevel))
                    buf[y, x] = (int(196 * lv), int(146 * lv), int(58 * lv), 255)
                elif d > 0.68:
                    buf[y, x] = (24, 20, 26, 255)
                else:
                    # Haunted cyan-black mirror glass interior
                    streak = ((x + y) % 17) < 2
                    buf[y, x] = (38, 66, 74, 255) if streak else (18, 34, 42, 255)

    canvas = Image.fromarray(buf, mode="RGBA")

    # Composite eerie cyan-tinted ghost reflection inside the mirror oval!
    refl = crisp_downsample(thrall_img, 76)
    ra = np.array(refl)
    # Tint ghostly cyan-pale and mask strictly inside glass oval
    for yy in range(refl.height):
        for xx in range(refl.width):
            if ra[yy, xx, 3] > 60:
                gx = 24 + xx
                gy = 24 + yy
                nx = (gx - cx) / 34.0
                ny = (gy - cy) / 48.0
                if nx * nx + ny * ny < 0.67:
                    lum = (int(ra[yy, xx, 0]) + int(ra[yy, xx, 1]) + int(ra[yy, xx, 2])) // 3
                    buf[gy, gx] = (
                        min(255, 28 + lum // 2),
                        min(255, 68 + int(lum * 0.75)),
                        min(255, 78 + int(lum * 0.8)),
                        255,
                    )

    return Image.fromarray(buf, mode="RGBA")


def build_recolored_npc_sheet(src_sheet: Image.Image, hue_mode: str) -> Image.Image:
    """Creates distinct HD-2D 3x4 chibi sheets for Safe-House / Village NPCs so zero fillRect boxes remain."""
    arr = np.array(src_sheet).astype(np.int32)
    r, g, b, a = arr[:, :, 0], arr[:, :, 1], arr[:, :, 2], arr[:, :, 3]
    mask = a > 40

    if hue_mode == "hunter":
        # Safe House Captain / Operator: olive-khaki tactical coat, dark brown hair, no red forehead gem
        red_gem = mask & (r > 150) & (g < 75) & (b < 75)
        r[red_gem], g[red_gem], b[red_gem] = 195, 155, 130
        dark_coat = mask & (r < 95) & (g < 85) & (b < 95) & (r > 22)
        r[dark_coat] = np.clip(r[dark_coat] + 18, 0, 255)
        g[dark_coat] = np.clip(g[dark_coat] + 34, 0, 255)
        b[dark_coat] = np.clip(b[dark_coat] + 12, 0, 255)
    elif hue_mode == "mech":
        # HQ Gold-Forge Engineer: industrial navy-teal coveralls & amber visor tint
        white_coat = mask & (r > 165) & (g > 165) & (b > 170)
        r[white_coat] = (r[white_coat] * 38) // 100
        g[white_coat] = (g[white_coat] * 64) // 100
        b[white_coat] = (b[white_coat] * 78) // 100
    elif hue_mode == "doc":
        # HQ Medical / Ghost-Candle Researcher: pale mint-silver coat & silver hair
        dark_hair = mask & (r < 85) & (g < 85) & (b < 98) & (r > 24)
        r[dark_hair] = np.clip(r[dark_hair] + 95, 0, 255)
        g[dark_hair] = np.clip(g[dark_hair] + 102, 0, 255)
        b[dark_hair] = np.clip(b[dark_hair] + 115, 0, 255)
    elif hue_mode == "bar":
        # Intelligence Broker / Archive Liaison: burgundy-plum jacket
        gold_armor = mask & (r > 155) & (g > 110) & (b < 95)
        r[gold_armor] = np.clip((r[gold_armor] * 68) // 100, 0, 255)
        g[gold_armor] = np.clip((g[gold_armor] * 32) // 100, 0, 255)
        b[gold_armor] = np.clip(b[gold_armor] + 55, 0, 255)

    out = np.stack([np.clip(r, 0, 255), np.clip(g, 0, 255), np.clip(b, 0, 255), a], axis=-1).astype(np.uint8)
    return Image.fromarray(out, mode="RGBA")


def main():
    # 1. Install 4 Party Battle Sprites (~118-124px crisp combat height, dog ~94px)
    hero_specs = [
        ("hd_yang_jian.png", "char_kain.png", 122),
        ("hd_wang_xiaoming.png", "char_lin.png", 120),
        ("hd_zhang_wei.png", "char_rex.png", 120),
        ("hd_nightmare_hound.png", "char_bolt.png", 92),
    ]
    for src_name, dst_name, th in hero_specs:
        im = crisp_downsample(Image.open(CONCEPTS / src_name), th)
        im.save(ASSETS / dst_name)
        print(f"Installed hero {dst_name}: {im.size}")

    # 2. Install 5 Ghost / Boss Sprites
    ghost_specs = [
        ("hd_starved_ghost.png", "boss_kronos.png", 214),
        ("hd_knocking_elder.png", "enemy_guardian.png", 146),
        ("hd_headless_shadow.png", "enemy_turret.png", 138),
        ("hd_candle_thrall.png", "enemy_scorpion.png", 122),
    ]
    for src_name, dst_name, th in ghost_specs:
        im = crisp_downsample(Image.open(CONCEPTS / src_name), th)
        im.save(ASSETS / dst_name)
        print(f"Installed ghost {dst_name}: {im.size}")

    mirror_im = build_haunted_mirror_enemy(Image.open(CONCEPTS / "hd_candle_thrall.png"))
    mirror_im.save(ASSETS / "enemy_crawler.png")
    mirror_im.save(CONCEPTS / "hd_haunted_mirror.png")
    print(f"Installed ghost enemy_crawler.png: {mirror_im.size}")

    # 3. Install 4 Party Overworld Chibi 3x4 Sheets + 4 Town NPC Chibi Sheets
    ow_specs = [
        ("ow_yang_sheet.png", "ow_kain.png"),
        ("ow_wang_sheet.png", "ow_lin.png"),
        ("ow_zhang_sheet.png", "ow_rex.png"),
        ("ow_hound_sheet.png", "ow_bolt.png"),
    ]
    for src_name, dst_name in ow_specs:
        shutil.copy2(CONCEPTS / src_name, ASSETS / dst_name)
        print(f"Installed overworld sheet {dst_name}")

    yang_sh = Image.open(CONCEPTS / "ow_yang_sheet.png")
    wang_sh = Image.open(CONCEPTS / "ow_wang_sheet.png")
    zhang_sh = Image.open(CONCEPTS / "ow_zhang_sheet.png")

    build_recolored_npc_sheet(yang_sh, "hunter").save(ASSETS / "ow_npc_hunter.png")
    build_recolored_npc_sheet(wang_sh, "mech").save(ASSETS / "ow_npc_mech.png")
    build_recolored_npc_sheet(wang_sh, "doc").save(ASSETS / "ow_npc_doc.png")
    build_recolored_npc_sheet(zhang_sh, "bar").save(ASSETS / "ow_npc_bar.png")
    print("Installed 4 town NPC overworld chibi sheets!")

    # 4. Install 3 Supernatural Vehicles + 4 Modular Weapons
    veh_specs = [
        ("hd_veh_gold_tank.png", "tank_hull.png"),
        ("hd_veh_ghost_bus.png", "tank_hull_bison.png"),
        ("hd_veh_ghost_taxi.png", "tank_hull_wasp.png"),
        ("hd_tank_cannon_std.png", "tank_cannon_std.png"),
        ("hd_tank_cannon_heavy.png", "tank_cannon_heavy.png"),
        ("hd_tank_vulcan.png", "tank_vulcan.png"),
        ("hd_tank_se_pod.png", "tank_se_pod.png"),
    ]
    for src_name, dst_name in veh_specs:
        shutil.copy2(CONCEPTS / src_name, ASSETS / dst_name)
        print(f"Installed vehicle/part {dst_name}: {Image.open(ASSETS / dst_name).size}")


if __name__ == "__main__":
    main()
