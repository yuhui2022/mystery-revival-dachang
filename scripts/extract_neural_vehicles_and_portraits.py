"""
Extracts and installs genuine neural 32-bit pixel-art vehicles, modular weapons,
Haunted Mirror monster, and Chapter 1 dialogue portraits (Liu Xiaoyu, Zhou Zheng, Human-Skin Paper).
Outputs QA composite sheet to assets/concepts/_neural_vehicles_portraits_qa.png for visual verification.
"""

from pathlib import Path
import sys
import numpy as np
from scipy import ndimage
from PIL import Image, ImageOps

sys.path.insert(0, str(Path(__file__).parent))
from extract_hd_character_art import chroma_key_rgba, crop_tight
from install_all_hd_models import crisp_downsample

BRAIN = Path(r"C:\Users\20969\.gemini\antigravity\brain\54f151d9-d733-4961-800c-133354df081a")
CONCEPTS = Path(r"d:\Antigravity\iron-horizon\assets\concepts")
ASSETS = Path(r"d:\Antigravity\iron-horizon\assets")

VEH_SHEET = BRAIN / "arcade_vehicles_weapons_sheet_1796455587585.jpg"
PORTRAIT_SHEET = BRAIN / "hd2d_sprite_portrait_sheet_1796455683715.jpg"


def place_on_canvas(im: Image.Image, cw: int, ch: int, bottom_margin: int = 8) -> Image.Image:
    out = Image.new("RGBA", (cw, ch), (0, 0, 0, 0))
    ox = (cw - im.width) // 2
    oy = ch - im.height - bottom_margin
    out.alpha_composite(im, (max(0, ox), max(0, oy)))
    return out


def stamp_4444_on_bus(bus_im: Image.Image) -> Image.Image:
    """Adds subtle glowing '4444' pixel LEDs onto the red front destination sign of Ghost Bus."""
    arr = np.array(bus_im)
    # Find bright red sign box near top-left of bus (x < width*0.25, y < height*0.35)
    h, w, _ = arr.shape
    sub = arr[: int(h * 0.35), : int(w * 0.25)]
    red_mask = (sub[:, :, 3] > 200) & (sub[:, :, 0] > 185) & (sub[:, :, 1] < 95) & (sub[:, :, 2] < 95)
    ys, xs = np.where(red_mask)
    if len(xs) > 10:
        cx = int(np.mean(xs))
        cy = int(np.mean(ys))
        # Darken small LED backing slightly & draw 4 tiny bright yellow-white '4' glyphs
        y0, y1 = max(0, cy - 3), min(h, cy + 4)
        x0, x1 = max(0, cx - 11), min(w, cx + 12)
        arr[y0:y1, x0:x1, 0] = (arr[y0:y1, x0:x1, 0].astype(int) * 45) // 100
        arr[y0:y1, x0:x1, 1] = (arr[y0:y1, x0:x1, 1].astype(int) * 25) // 100
        arr[y0:y1, x0:x1, 2] = (arr[y0:y1, x0:x1, 2].astype(int) * 25) // 100
        d4 = [(0, 0), (0, 1), (0, 2), (1, 2), (2, 0), (2, 1), (2, 2), (2, 3), (2, 4)]
        for i in range(4):
            bx = cx - 9 + i * 5
            by = cy - 2
            for dx, dy in d4:
                if 0 <= by + dy < h and 0 <= bx + dx < w:
                    arr[by + dy, bx + dx] = (255, 92, 82, 255)
    return Image.fromarray(arr, mode="RGBA")


def main():
    # 1. Extract Vehicles & Modular Weapons from VEH_SHEET
    veh_raw = np.array(Image.open(VEH_SHEET).convert("RGB"))
    veh_rgba = chroma_key_rgba(veh_raw)

    tank_hi = crop_tight(veh_rgba.crop((80, 8, 945, 306)), pad=2)
    bus_hi = crop_tight(veh_rgba.crop((44, 310, 982, 620)), pad=2)
    taxi_hi = crop_tight(veh_rgba.crop((164, 619, 862, 848)), pad=2)

    # Row 4 weapons: flip horizontally so all barrels/tubes point LEFT!
    gun_std_hi = ImageOps.mirror(crop_tight(veh_rgba.crop((12, 898, 260, 968)), pad=2))
    gun_hvy_hi = ImageOps.mirror(crop_tight(veh_rgba.crop((268, 850, 622, 1016)), pad=2))
    vulcan_hi = ImageOps.mirror(crop_tight(veh_rgba.crop((628, 882, 816, 982)), pad=2))
    se_pod_hi = ImageOps.mirror(crop_tight(veh_rgba.crop((824, 878, 1012, 988)), pad=2))

    # Save high-res showcase versions in concepts/
    tank_hi.save(CONCEPTS / "hd_veh_gold_tank.png")
    bus_hi.save(CONCEPTS / "hd_veh_ghost_bus.png")
    taxi_hi.save(CONCEPTS / "hd_veh_ghost_taxi.png")
    gun_std_hi.save(CONCEPTS / "hd_tank_cannon_std.png")
    gun_hvy_hi.save(CONCEPTS / "hd_tank_cannon_heavy.png")
    vulcan_hi.save(CONCEPTS / "hd_tank_vulcan.png")
    se_pod_hi.save(CONCEPTS / "hd_tank_se_pod.png")

    # Downsample cleanly to crisp combat resolution & standardize hull canvas (256x128)
    tank_sm = place_on_canvas(crisp_downsample(tank_hi, 86), 256, 128, bottom_margin=8)
    bus_sm = place_on_canvas(stamp_4444_on_bus(crisp_downsample(bus_hi, 92)), 264, 132, bottom_margin=8)
    taxi_sm = place_on_canvas(crisp_downsample(taxi_hi, 78), 236, 124, bottom_margin=8)

    gun_std_sm = crisp_downsample(gun_std_hi, 22)
    gun_hvy_sm = crisp_downsample(gun_hvy_hi, 46)
    vulcan_sm = crisp_downsample(vulcan_hi, 24)
    se_pod_sm = crisp_downsample(se_pod_hi, 32)

    tank_sm.save(ASSETS / "tank_hull.png")
    bus_sm.save(ASSETS / "tank_hull_bison.png")
    taxi_sm.save(ASSETS / "tank_hull_wasp.png")
    gun_std_sm.save(ASSETS / "tank_cannon_std.png")
    gun_hvy_sm.save(ASSETS / "tank_cannon_heavy.png")
    vulcan_sm.save(ASSETS / "tank_vulcan.png")
    se_pod_sm.save(ASSETS / "tank_se_pod.png")

    print("Installed neural vehicles & weapons:")
    for fn in ["tank_hull.png", "tank_hull_bison.png", "tank_hull_wasp.png", "tank_cannon_std.png", "tank_cannon_heavy.png", "tank_vulcan.png", "tank_se_pod.png"]:
        print(" ", fn, Image.open(ASSETS / fn).size)

    # 2. Extract Haunted Mirror + 3 Chapter 1 Story Portraits from PORTRAIT_SHEET
    port_raw = np.array(Image.open(PORTRAIT_SHEET).convert("RGB"))
    h, w, _ = port_raw.shape
    mh, mw = h // 2, w // 2

    quad_specs = [
        ("hd_haunted_mirror.png", 0, 0),
        ("hd_portrait_xiaoyu.png", 0, 1),
        ("hd_portrait_zhouzheng.png", 1, 0),
        ("hd_portrait_skinpaper.png", 1, 1),
    ]
    extracted_p = {}
    for fname, ri, ci in quad_specs:
        q = port_raw[ri * mh + 6 : (ri + 1) * mh - 6, ci * mw + 6 : (ci + 1) * mw - 6]
        im = crop_tight(chroma_key_rgba(q), pad=3)
        im.save(CONCEPTS / fname)
        extracted_p[fname] = im
        print(f"Extracted {fname}: {im.size}")

    # Install Haunted Mirror enemy & 3 crisp portraits into assets/
    mirror_sm = crisp_downsample(extracted_p["hd_haunted_mirror.png"], 136)
    mirror_sm.save(ASSETS / "enemy_crawler.png")
    print("Installed neural enemy_crawler.png:", mirror_sm.size)

    for src_k, dst_k in [
        ("hd_portrait_xiaoyu.png", "portrait_xiaoyu.png"),
        ("hd_portrait_zhouzheng.png", "portrait_zhouzheng.png"),
        ("hd_portrait_skinpaper.png", "portrait_skinpaper.png"),
    ]:
        pim = crisp_downsample(extracted_p[src_k], 156)
        pim.save(ASSETS / dst_k)
        print(f"Installed {dst_k}: {pim.size}")

    # 3. Build QA Verification Sheet (testing exact weapon hardpoint offsets on all 3 neural vehicles + 4 portraits!)
    qa = Image.new("RGBA", (1160, 560), (20, 22, 32, 255))
    arr = np.array(qa)
    for y in range(0, 560, 16):
        for x in range(0, 1160, 16):
            even = ((x // 16) + (y // 16)) % 2 == 0
            arr[y : y + 16, x : x + 16] = (32, 36, 48, 255) if even else (20, 22, 30, 255)
    qa = Image.fromarray(arr, mode="RGBA")

    # Test exact hardpoint offsets matching drawTankSideView order (1: mainGun behind hull, 2: hull, 3: vulcan, 4: se_pod)
    test_mounts = [
        (tank_sm, gun_hvy_sm, (14, 34), vulcan_sm, (38, 64), se_pod_sm, (132, 12)),
        (bus_sm, gun_std_sm, (32, 24), vulcan_sm, (-16, 80), se_pod_sm, (148, 4)),
        (taxi_sm, gun_std_sm, (36, 30), vulcan_sm, (6, 68), se_pod_sm, (124, 18)),
    ]
    for idx, (hull, mg, m_off, vg, v_off, se, s_off) in enumerate(test_mounts):
        comp = Image.new("RGBA", (340, 180), (0, 0, 0, 0))
        ox, oy = 48, 28
        comp.alpha_composite(mg, (ox + m_off[0], oy + m_off[1]))
        comp.alpha_composite(hull, (ox, oy))
        comp.alpha_composite(vg, (ox + v_off[0], oy + v_off[1]))
        comp.alpha_composite(se, (ox + s_off[0], oy + s_off[1]))
        qa.alpha_composite(comp, (16 + idx * 380, 20))

    # Row 2: Bare hulls + Haunted Mirror + 3 Story Portraits!
    qa.alpha_composite(tank_sm, (30, 220))
    qa.alpha_composite(bus_sm, (320, 220))
    qa.alpha_composite(taxi_sm, (620, 226))
    qa.alpha_composite(mirror_sm, (920, 206))

    px = 60
    for fn in ["portrait_xiaoyu.png", "portrait_zhouzheng.png", "portrait_skinpaper.png"]:
        im = Image.open(ASSETS / fn)
        qa.alpha_composite(im, (px, 384))
        px += 220

    # Also show 4 weapons individually at bottom-right
    wx = 740
    for fn in ["tank_cannon_std.png", "tank_cannon_heavy.png", "tank_vulcan.png", "tank_se_pod.png"]:
        im = Image.open(ASSETS / fn)
        qa.alpha_composite(im, (wx, 430))
        wx += im.width + 18

    qa_out = CONCEPTS / "_neural_vehicles_portraits_qa.png"
    qa.save(qa_out)
    print("Saved QA composite:", qa_out)


if __name__ == "__main__":
    main()
