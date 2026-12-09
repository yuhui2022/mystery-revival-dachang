// ============================================================================
// 《神秘复苏：大昌市档案》第一章（前300章五幕长篇）全屏动态剧情 CG 档案馆目录
// 支持：剧情内自动触发全屏 Ken Burns 推拉镜头 + 实时粒子光影演出 + 标题/菜单画廊鉴赏
// ============================================================================

import type { CgFxKind } from '../types.ts';

export interface CgArchiveEntry {
  id: string;
  code: string;
  actLabel: string;
  title: string;
  assetId: string;
  fx: CgFxKind;
  panFrom: { x: number; y: number; scale: number };
  panTo: { x: number; y: number; scale: number };
  summary: string;
  galleryLines: string[];
}

export const CG_ARCHIVE: CgArchiveEntry[] = [
  {
    id: 'cg_ghost_eye',
    code: 'CG-01',
    actLabel: '第一幕 · 七中鬼敲门',
    title: '白骨鬼眼 · 一层鬼域初开',
    assetId: 'cg_ghost_eye',
    fx: 'crimson',
    panFrom: { x: -12, y: -6, scale: 1.04 },
    panTo: { x: 14, y: 8, scale: 1.11 },
    summary: '大昌七中晚自习沦为敲门鬼死域，杨间于白骨树下吞噬鬼眼，猩红鬼域破暗而出。',
    galleryLines: [
      '“咚、咚咚……”黑衫老人的敲门声回荡在死寂的教学楼走廊，凡是听到敲门声的人都在劫难逃。',
      '绝境之中，惨白的白骨树在操场裂隙疯长，杨间咬碎牙齿吞下那颗躁动的猩红鬼眼——额头竖瞳骤然睁开，红光撕开了必死鬼域！',
    ],
  },
  {
    id: 'cg_skin_paper',
    code: 'CG-02',
    actLabel: '第一幕 · 禁忌遗物',
    title: '人皮纸 · 跨越死亡的预言',
    assetId: 'cg_skin_paper',
    fx: 'candle',
    panFrom: { x: 8, y: 6, scale: 1.03 },
    panTo: { x: -10, y: -8, scale: 1.10 },
    summary: '摇曳红烛下，暗褐色人皮纸自行浮现渗血黑字：“我叫杨间，当你看到这句话的时候我已经死了……”',
    galleryLines: [
      '冰冷粗糙的人皮纸在红鬼烛的映照下渗出如血管般蠕动的漆黑墨迹：“我叫杨间，当你看到这句话的时候我已经死了……”',
      '它从不说假话，却永远在最关键的活路背后埋下令人毛骨悚然的致命陷阱。',
    ],
  },
  {
    id: 'cg_furen_mall',
    code: 'CG-03',
    actLabel: '第一幕 · 福仁商场死域',
    title: '无头黑影 · 假人模特的注视',
    assetId: 'cg_furen_mall',
    fx: 'crimson',
    panFrom: { x: -14, y: 4, scale: 1.04 },
    panTo: { x: 12, y: -6, scale: 1.11 },
    summary: '漆黑停电的福仁商场中庭，漫地无头模特簇拥着摩天无头鬼影，杨间抬手睁开手背鬼眼正面对峙。',
    galleryLines: [
      '停电封锁的福仁商场里，所有塑料模特的头颅不翼而飞，只剩一道高达数米的无头漆黑鬼影伫立在血色橱窗前。',
      '“能对付鬼的只有鬼——既然我的鬼眼迟早会复苏，那就把这只无头鬼影关押驾驭，逼出第一重平衡！”',
    ],
  },
  {
    id: 'cg_huanggang_coffin',
    code: 'CG-04',
    actLabel: '第二幕 · 黄岗村鬼棺',
    title: '血色鬼棺 · 村落即是厉鬼',
    assetId: 'cg_huanggang_coffin',
    fx: 'mist',
    panFrom: { x: 12, y: 0, scale: 1.03 },
    panTo: { x: -12, y: -6, scale: 1.10 },
    summary: '白灯笼高悬的黄岗村古祠堂内，朱漆斑驳的血色鬼棺裂开一线缝隙，杨间勘破“全村即鬼”的差额铁律。',
    galleryLines: [
      '惨白的引魂灯笼在阴冷雾气中摇晃，祠堂正中的血色木棺半掩着棺盖，漆黑鬼手顺着缝隙悄然窥视。',
      '“原来如此……鬼棺里的根本不是鬼，整个黄岗村本身就是一只无解的鬼！不杀鬼，只凑齐差额，让它自己滚回棺材！”',
    ],
  },
  {
    id: 'cg_ghost_bus',
    code: 'CG-05',
    actLabel: '第二幕 · 迷雾停靠站',
    title: '4444号 · 冲破阴霾的灵异公交',
    assetId: 'cg_ghost_bus',
    fx: 'mist',
    panFrom: { x: 16, y: 4, scale: 1.04 },
    panTo: { x: -10, y: -4, scale: 1.10 },
    summary: '青黑死城公路尽头，无人驾驶的 4444 号老式公交车亮着猩红灯牌撞破浓雾，车厢内坐满了死寂的乘客。',
    galleryLines: [
      '刺耳的刹车气阀声划破死寂，亮着血红【4444】灯牌的斑驳公交车自青黑阴霾深处驶来，昏暗车窗后映出一双双麻木冰冷的红眼。',
      '车在按规则行驶，一旦熄火满车厉鬼皆会失控；但只要握住它的方向盘，世上没有任何灵异拦得住它的撞击！',
    ],
  },
  {
    id: 'cg_xiaoqiang_club',
    code: 'CG-06',
    actLabel: '第三幕 · 小强俱乐部暗战',
    title: '恶鬼反戈 · 围剿不死王小强',
    assetId: 'cg_xiaoqiang_club',
    fx: 'sparks',
    panFrom: { x: -10, y: 6, scale: 1.04 },
    panTo: { x: 12, y: -6, scale: 1.11 },
    summary: '地下防空金库内，反水归顺的张韩释放背后狰狞恶鬼刺青，与杨间鬼眼联手围杀“不死王小强”。',
    galleryLines: [
      '脱离俱乐部的张韩撕开皮衣，背后青黑恶鬼刺青化作摩天黑影扑出，与杨间左右合围！胸膛被打穿的王小强却狞笑着站起——一具森白的寄生鬼骷髅正死死缝合着他的血肉！',
      '“打不死？在鬼眼与纯金封锁面前，没有真正的不死之身——给我连他胸口那只鬼骷髅一起焊死！”',
    ],
  },
  {
    id: 'cg_hanging_revival',
    code: 'CG-07',
    actLabel: '第四幕 · 民国古宅豪赌',
    title: '头七还魂 · 铜镜鬼绳逆天改命',
    assetId: 'cg_hanging_revival',
    fx: 'mirror',
    panFrom: { x: 0, y: 10, scale: 1.03 },
    panTo: { x: 0, y: -10, scale: 1.12 },
    summary: '民国古宅铜镜前，杨间毅然踏上鬼绳自缢——鬼镜、鬼绳、无头鬼影与鬼眼剧烈相争，于头七之夜逆天复苏！',
    galleryLines: [
      '为了打破必死的厉鬼复苏绝局，杨间在民国铜镜前主动将脖颈套入老旧草绳，任由冰冷的窒息吞没最后一道活人意识。',
      '镜中苍白鬼手、梁上夺命鬼绳与脚下无头黑影疯狂撕扯——刹那间三鬼死机平衡，额头鬼眼迸发滔天红芒，杨间于死亡尽头睁眼归来！',
    ],
  },
  {
    id: 'cg_five_sec_plan',
    code: 'CG-08',
    actLabel: '第五幕 · 大昌死城终局',
    title: '五秒计划 · 千米棺材钉贯颅',
    assetId: 'cg_five_sec_plan',
    fx: 'crimson',
    panFrom: { x: 14, y: 4, scale: 1.04 },
    panTo: { x: -14, y: -6, scale: 1.12 },
    summary: '五层猩红鬼域将整座青黑死城一分为二，杨间于一千米外掷出染血棺材钉，一击贯穿 S 级源头饿死鬼眉心！',
    galleryLines: [
      '“给我五秒钟就够了！”五层猩红鬼域化作笔直的红光走廊，强行劈开了笼罩大昌市上空的滔天青黑阴霾！',
      '裹挟着雷霆血光的锈迹棺材钉跨越一千米虚空，在第四阶段寿衣饿死鬼抬手之前，精准无比地贯穿了源头眉心——大昌市，天亮了！',
    ],
  },
];

export function getCgEntry(id: string): CgArchiveEntry | undefined {
  return CG_ARCHIVE.find((c) => c.id === id);
}
