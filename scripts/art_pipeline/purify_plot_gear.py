import re
from pathlib import Path

SRC = Path(r"d:\Antigravity\iron-horizon\src")


def patch_equip(text, eid, name=None, desc=None, anim=None, atk=None, price=None):
    m = re.search(r"  %s: \{.*?\n  \},\n" % re.escape(eid), text, re.S)
    if not m:
        print("MISSING equip", eid)
        return text
    blk = m.group(0)
    nb = blk
    if name is not None:
        nb = re.sub(r"name: '[^']*'", "name: '%s'" % name, nb, count=1)
    if desc is not None:
        nb = re.sub(r"desc: '[^']*'", "desc: '%s'" % desc, nb, count=1)
    if anim is not None:
        nb = re.sub(r"anim: '[^']*'", "anim: '%s'" % anim, nb, count=1)
    if atk is not None:
        nb = re.sub(r"atk: \d+", "atk: %d" % atk, nb, count=1)
    if price is not None:
        nb = re.sub(r"price: \d+", "price: %d" % price, nb, count=1)
    return text.replace(blk, nb)


cat = (SRC / "data" / "catalog.ts").read_text(encoding="utf-8")
E = [
    ("hunter_revolver", "周正遗留·敲门鬼录音手机", "周正殉职前留下的录音手机，循环播放敲门鬼的敲门声——借鬼杀鬼，杨间的鬼眼红光顺着声纹锁定目标。", None, None, None),
    ("pulse_rifle", "鬼影共鸣·猩红鬼域", "无头鬼影与鬼眼产生共鸣，将五层鬼域压缩成笔直红光贯穿厉鬼。", None, None, None),
    ("alloy_wrench", "坟土封棺·死人土", "冯全从鬼棺里带出的三个月坟土，撒向厉鬼可封堵其行动轨迹。", "wrench_smash", None, None),
    ("arc_hammer", "黄岗村·引魂白幡", "黄岗古村灵堂的引魂幡，挥动时亡魂缠绕目标，拖慢其杀人规律。", "wrench_smash", None, None),
    ("titan_knuckle", "刺青恶鬼·凶爪", "张韩背后刺青恶鬼的凶爪，以自身阳气为引，撕裂厉鬼的鬼躯。", "soldier_combo", None, None),
    ("cyber_fang", "无头鬼影·死机黑爪", "死机无头鬼影的黑爪，被它抓住的东西会像死机一样彻底停转。", None, None, None),
    ("dog_vest", "鬼绳残段·死机封印", "缠在无头鬼影颈部的鬼绳残段，维持它的死机平衡，使其不被鬼眼反噬。", None, None, None),
    ("ghost_cleaver", "白骨树·猩红鬼眼残珠", "七中白骨树上遗落的另一颗鬼眼残珠，镶入手背即可开启第二只鬼眼，攻击+84，速度+4。", "rifle_burst", None, None),
    ("ghost_scissors", "民国铜镜·替死残片", "民国铜镜的碎片，映出目标的死相并让其替死，攻击+76，防御+8，驾驶+8。", "wrench_smash", None, None),
    ("blood_fang_exo", "死机鬼影·金封符", "以黄金封存死机符，注入无头鬼影后黑爪停转之力暴增！攻击+62，速度+5。", None, None, None),
    ("hound_gold_vest", "黄金封魄·死机护甲", "【灵异合成护甲】以液态纯金封魄，让死机鬼影不再外泄阴气，攻击+16，防御+44！", None, None, None),
    ("cursed_music_box", "民国古宅·替死鬼镜信物", "镜中替死——每场战斗首次受致命伤必定锁血 1 HP！攻击+18，防御+10。", None, None, None),
]
for eid, name, desc, anim, atk, price in E:
    cat = patch_equip(cat, eid, name, desc, anim, atk, price)

REPL = [
    ("name: '凯撒火炉灵异弹'", "name: '红鬼烛燃魂弹'"),
    ("封存凯撒大酒店火炉之火，点燃厉鬼躯体，每回合持续烧毁大量灵异本源！", "点燃红鬼烛引来烛火缠身，持续灼烧厉鬼的灵异本源！"),
    ("熔铸【恶犬·24K纯金战甲】(犬甲)", "熔铸【黄金封魄·死机护甲】"),
    ("鬼梦恶犬专属黄金护甲：攻击+16，防御+44！", "死机无头鬼影专属黄金护甲：攻击+16，防御+44！"),
    ("封存【八音盒诅咒残章】(不死遗物)", "封存【民国替死鬼镜信物】(不死遗物)"),
    ("不死旋律庇护：攻击+18，每场战斗首次受致命伤必定锁血 1 HP！", "镜中替死庇护：攻击+18，每场战斗首次受致命伤必定锁血 1 HP！"),
    ("锻造【方世明·锈迹鬼剪刀】(传说武器)", "锻造【民国铜镜·替死残片】(传说武器)"),
    ("朋友圈镇派凶器：攻击+76、防御+8、驾驶+8（杨间/冯全/张韩皆可装备）。", "民国铜镜碎片：攻击+76、防御+8、驾驶+8（杨间/冯全/张韩皆可装备）。"),
    ("深埋在西北迷雾路口的传说凶器【凯撒高大男尸·鬼柴刀 (攻+84)】！", "深埋在西北迷雾路口的【白骨树·猩红鬼眼残珠 (攻+84)】！"),
    ("七中旧址外遗落的【八音盒诅咒残章 (不死旋律锁血遗物)】！", "七中旧址外遗落的【民国古宅·替死鬼镜信物 (锁血遗物)】！"),
    ("诅咒左轮·必中枪击", "诅咒追命·必中索命"),
    ("建议先穿戴【百衲寿衣】与【鬼柴刀/鬼剪刀】再迎战！", "建议先穿戴【百衲寿衣】与【铜镜替死残片】再迎战！"),
    ("'pulse_rifle',\n  'arc_hammer',\n  'titan_knuckle',\n  'blood_fang_exo',\n  'kevlar_vest',\n  'soldier_plate',\n  'shroud_cloak',", "'kevlar_vest',\n  'shroud_cloak',"),
]
for a, b in REPL:
    if a in cat:
        cat = cat.replace(a, b)
    else:
        print("MISSING catalog", a[:30])
(SRC / "data" / "catalog.ts").write_text(cat, encoding="utf-8")


def sub(path, pairs):
    p = SRC / path
    t = p.read_text(encoding="utf-8")
    for a, b in pairs:
        if a in t:
            t = t.replace(a, b)
        else:
            print("MISSING", path, a[:34])
    p.write_text(t, encoding="utf-8")


sub("battle/battleScene.ts", [
    ("【棺材钉破邪弹 / 液态纯金封魔弹 / 凯撒火炉弹 / 白色鬼烛弹】", "【棺材钉破邪弹 / 液态纯金封魔弹 / 红鬼烛燃魂弹 / 白色鬼烛弹】"),
    ("杨间张开五层猩红鬼域笼罩战场，发裂长枪贯穿厉鬼造成 1.55 倍无视规律伤害！", "杨间额头与手背双眼齐开，五层猩红鬼域笼罩战场，鬼域红光贯穿厉鬼造成 1.55 倍无视规律伤害！"),
    ("【鬼梦恶犬】潜入梦境化作黑影狂暴撕咬！", "【死机无头鬼影】从杨间脚下的影子里站起，黑爪狂暴撕裂！"),
    ("受到凯撒灵异炉火焚烧", "受到红鬼烛烛火缠身灼烧"),
    ("凯撒炉火灼烧!", "红烛缠身灼烧!"),
    ("八音盒诅咒残章 (undyingOnce", "民国替死鬼镜信物 (undyingOnce"),
    ("★八音盒锁血 1 HP!", "★鬼镜替死锁血 1 HP!"),
    ("// 鬼梦恶犬：三道黑红撕裂爪痕", "// 死机无头鬼影：三道黑红撕裂爪痕"),
])
sub("data/story.ts", [
    ("我已经为你配发了黄金手枪与鬼血镇静剂", "我已经为你配发了周正留下的敲门鬼录音手机与鬼血镇静剂"),
    ("西北(4,8)埋着【鬼柴刀】；七中外(30,30)遗落【诅咒八音盒】", "西北(4,8)埋着【白骨树鬼眼残珠】；七中外(30,30)遗落【替死鬼镜信物】"),
    ("缓缓举起黄金左轮：", "缓缓抬起右手，手背上第二只鬼眼睁开："),
    ("唤醒父亲遗留【鬼梦恶犬】入队", "唤醒从杨间脚下影子里站起的【死机无头鬼影】入队"),
    ("杨间 + 冯全 + 张韩 + 鬼梦恶犬", "杨间 + 冯全 + 张韩 + 死机无头鬼影"),
    ("第4幕：古宅头七复活唤醒【鬼梦恶犬】", "第4幕：古宅头七复活唤醒【死机无头鬼影】"),
    ("获得专属武器【发裂的红缨长枪】", "获得【鬼影共鸣·猩红鬼域】"),
    ("金库暗格里锁着总部原本调拨给负责人的武器【发裂的红缨长枪】", "金库暗格里锁着总部封存的奇物【鬼影共鸣·猩红鬼域】"),
    ("举起黑洞洞的左轮惨笑", "抬起布满红线的手惨笑，背后许愿鬼的黑影张开了嘴"),
    ("唤醒【鬼梦恶犬】", "唤醒【死机无头鬼影】"),
    ("鬼梦恶犬", "死机无头鬼影"),
])
sub("data/cgCatalog.ts", [("杨间举起黄金手枪正面对峙", "杨间抬手睁开手背鬼眼正面对峙")])
sub("state/gameState.ts", [
    ("name: '鬼梦恶犬',", "name: '死机无头鬼影',"),
    ("roleTitle: '梦魇黑犬',", "roleTitle: '三鬼死机平衡',"),
    ("鬼梦恶犬只能装备战犬专属武器/护甲或通用灵异遗物！", "死机无头鬼影只能装备鬼影专属奇物或通用灵异遗物！"),
])
sub("ui/panels.ts", [
    ("可在工坊合成或市郊按M探测鬼柴刀/八音盒", "可在工坊合成或市郊按M探测鬼眼残珠/替死鬼镜信物"),
    ("'恶犬专武'", "'鬼影专武'"),
])
sub("main.ts", [
    ("开启古村东池遗物箱：获得凶器【凯撒染血锈柴刀】(攻+64，已入武具箱) 与 +600 G！", "开启古村东池遗物箱：获得奇物【黄岗村·引魂白幡】(攻+64，已入武具箱) 与 +600 G！"),
    ("唤醒【鬼梦恶犬】", "唤醒【死机无头鬼影】"),
])
print("done")
