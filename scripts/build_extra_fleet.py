import os
from PIL import Image, ImageDraw
from build_assets import OUT_DIR, finalize_pixel_sprite, grad_poly


def build_rex_soldier_sprite():
    # Soldier / Brawler "Rex" (94x108 muscular wasteland heavy trooper facing LEFT!)
    im = Image.new("RGBA", (90, 102), (0, 0, 0, 0))
    d = ImageDraw.Draw(im)

    # Back combat leg & steel-toe boot
    grad_poly(im, [(46, 60), (58, 60), (65, 84), (53, 84)], (86, 104, 72), (44, 54, 38))
    grad_poly(im, [(52, 82), (67, 82), (69, 95), (50, 95)], (82, 88, 102), (34, 38, 48), (146, 158, 182))

    # Front combat leg, heavy knee armor & boot
    grad_poly(im, [(28, 60), (42, 60), (36, 84), (22, 84)], (108, 128, 88), (54, 66, 44), (154, 178, 126))
    grad_poly(im, [(21, 68), (33, 68), (32, 78), (20, 78)], (168, 134, 64), (84, 62, 28), (235, 198, 108))
    grad_poly(im, [(16, 82), (36, 82), (36, 95), (14, 95)], (94, 102, 118), (38, 42, 54), (164, 176, 202))

    # Heavy Armored Chestplate & Tactical Belt
    grad_poly(im, [(27, 32), (56, 32), (58, 61), (26, 61)], (118, 136, 162), (48, 58, 76), (192, 210, 238))
    # Olive shoulder pauldron with hazard stripe
    grad_poly(im, [(38, 29), (62, 31), (60, 46), (38, 44)], (134, 158, 96), (62, 76, 44), (192, 218, 144))
    d.rectangle([26, 55, 58, 61], fill=(72, 52, 36, 255))
    d.rectangle([34, 56, 41, 60], fill=(238, 196, 82, 255))

    # Head: Rugged Soldier with Silver Buzzcut, Eyepatch/Scars, Determined Jaw
    grad_poly(im, [(30, 10), (50, 10), (52, 20), (30, 19)], (206, 214, 228), (118, 128, 148), (245, 248, 255))
    grad_poly(im, [(30, 17), (48, 17), (48, 32), (32, 32), (29, 26)], (236, 188, 152), (198, 142, 106))
    d.rectangle([30, 16, 50, 19], fill=(186, 44, 42, 255))  # crimson tactical headband
    d.rectangle([33, 21, 38, 25], fill=(24, 24, 34, 255))
    d.point((34, 22), fill=(255, 255, 255, 255))

    # Twin Heavy Hydraulic Power-Gauntlets raised in Brawler/Soldier Guard facing LEFT!
    grad_poly(im, [(6, 32), (26, 30), (28, 46), (8, 46)], (228, 166, 58), (126, 82, 26), (255, 222, 124))
    d.rectangle([6, 35, 11, 43], fill=(96, 236, 255, 255))  # kinetic knuckle glow!
    grad_poly(im, [(16, 42), (35, 40), (36, 53), (18, 53)], (198, 142, 48), (108, 68, 22), (245, 204, 108))

    finalize_pixel_sprite(im, 98, 110, weather=True).save(os.path.join(OUT_DIR, "char_rex.png"))


def build_variant_tank_hulls():
    # Recolor & re-detail tank_hull into Olive Desert "Sand Bison" & Crimson/Gold "Red Wasp"!
    wolf = Image.open(os.path.join(OUT_DIR, "tank_hull.png")).convert("RGBA")

    # 1. Sand Bison (Olive / Desert Khaki Heavy Tank)
    bison = wolf.copy()
    px = bison.load()
    for y in range(bison.height):
        for x in range(bison.width):
            r, g, b, a = px[x, y]
            if a == 0:
                continue
            # Swap cobalt blue armor tones (b > r + 25) into olive-khaki military armor!
            if b > r + 22 and b > g:
                nr = min(255, int(b * 0.78))
                ng = min(255, int(b * 0.84))
                nb = min(255, int(r * 0.68))
                px[x, y] = (nr, ng, nb, a)
            elif r > b + 45 and r > g + 35:
                # Nose stripe -> hazard amber-gold!
                px[x, y] = (min(255, int(r * 1.02)), min(255, int(r * 0.78)), 52, a)
    bison.save(os.path.join(OUT_DIR, "tank_hull_bison.png"))

    # 2. Red Wasp (Legendary Crimson / Gunmetal Tank — homage to Red Wolf!)
    wasp = wolf.copy()
    px2 = wasp.load()
    for y in range(wasp.height):
        for x in range(wasp.width):
            r, g, b, a = px2[x, y]
            if a == 0:
                continue
            if b > r + 22 and b > g:
                nr = min(255, int(b * 0.96))
                ng = min(255, int(r * 0.62))
                nb = min(255, int(r * 0.66))
                px2[x, y] = (nr, ng, nb, a)
            elif r > b + 45 and r > g + 35:
                # White-gold racing fang stripe!
                px2[x, y] = (248, 222, 132, a)
    wasp.save(os.path.join(OUT_DIR, "tank_hull_wasp.png"))


if __name__ == "__main__":
    build_rex_soldier_sprite()
    build_variant_tank_hulls()
    print("FLEET_SPRITES_OK")
