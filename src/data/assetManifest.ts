// ============================================================================
// 统一美术贴图、序列帧动画、战车武器挂点与外部音频资源配置总表 (Asset Manifest)
// 后续替换为你指定的贴图/序列帧或外部 BGM 音频时，只需修改此配置表或放入同名文件！
// ============================================================================

import type { SpriteManifestEntry, TankVisualConfig } from '../types.ts';

export const SPRITE_MANIFEST: Record<string, SpriteManifestEntry> = {
  // 1. 战斗场景远景背景 (960x380)
  bg_desert: { id: 'bg_desert', url: './assets/bg_desert.png', kind: 'single' },
  bg_bunker: { id: 'bg_bunker', url: './assets/bg_bunker.png', kind: 'single' },
  bg_mansion: { id: 'bg_mansion', url: './assets/bg_mansion.png', kind: 'single' },

  // 2. 我方角色横版战斗贴图（支持单张静态图，也支持切换为 kind: 'sheet' 多帧序列图！）
  battle_kain: {
    id: 'battle_kain',
    url: './assets/char_kain.png',
    kind: 'single',
    scale: 1.0,
    offsetX: 0,
    offsetY: 0,
    // 示例：若后续换为 4列x2行 动作精灵表，只需改为 kind: 'sheet', cols: 4, rows: 2, clips: { idle: { frames:[0,1], fps:4 }, attack: { frames:[2,3], fps:8 } }
  },
  battle_lin: {
    id: 'battle_lin',
    url: './assets/char_lin.png',
    kind: 'single',
    scale: 1.0,
    offsetX: 0,
    offsetY: 0,
  },
  battle_rex: {
    id: 'battle_rex',
    url: './assets/char_rex.png',
    kind: 'single',
    scale: 1.0,
    offsetX: 0,
    offsetY: 0,
  },
  battle_bolt: {
    id: 'battle_bolt',
    url: './assets/char_bolt.png',
    kind: 'single',
    scale: 1.0,
    offsetX: 0,
    offsetY: 0,
  },

  // 3. 大地图 3x4 四向行走图（主角小队 + 城镇安全屋 NPC 全量高精度 Chibi 接管）
  ow_kain: { id: 'ow_kain', url: './assets/ow_kain.png', kind: 'sheet', cols: 3, rows: 4 },
  ow_lin: { id: 'ow_lin', url: './assets/ow_lin.png', kind: 'sheet', cols: 3, rows: 4 },
  ow_rex: { id: 'ow_rex', url: './assets/ow_rex.png', kind: 'sheet', cols: 3, rows: 4 },
  ow_bolt: { id: 'ow_bolt', url: './assets/ow_bolt.png', kind: 'sheet', cols: 3, rows: 4 },
  ow_npc_hunter: { id: 'ow_npc_hunter', url: './assets/ow_npc_hunter.png', kind: 'sheet', cols: 3, rows: 4 },
  ow_npc_mech: { id: 'ow_npc_mech', url: './assets/ow_npc_mech.png', kind: 'sheet', cols: 3, rows: 4 },
  ow_npc_doc: { id: 'ow_npc_doc', url: './assets/ow_npc_doc.png', kind: 'sheet', cols: 3, rows: 4 },
  ow_npc_bar: { id: 'ow_npc_bar', url: './assets/ow_npc_bar.png', kind: 'sheet', cols: 3, rows: 4 },
  ow_npc_wang: { id: 'ow_npc_wang', url: './assets/ow_npc_wang.png', kind: 'sheet', cols: 3, rows: 4 },
  ow_npc_zhangwei: { id: 'ow_npc_zhangwei', url: './assets/ow_npc_zhangwei.png', kind: 'sheet', cols: 3, rows: 4 },

  // 4. 多战车分层底盘与可换装武器部件贴图
  tank_hull_wolf: { id: 'tank_hull_wolf', url: './assets/tank_hull.png', kind: 'single' },
  tank_hull_bison: { id: 'tank_hull_bison', url: './assets/tank_hull_bison.png', kind: 'single' },
  tank_hull_wasp: { id: 'tank_hull_wasp', url: './assets/tank_hull_wasp.png', kind: 'single' },

  tank_cannon_std: { id: 'tank_cannon_std', url: './assets/tank_cannon_std.png', kind: 'single' },
  tank_cannon_heavy: { id: 'tank_cannon_heavy', url: './assets/tank_cannon_heavy.png', kind: 'single' },
  tank_vulcan: { id: 'tank_vulcan', url: './assets/tank_vulcan.png', kind: 'single' },
  tank_se_pod: { id: 'tank_se_pod', url: './assets/tank_se_pod.png', kind: 'single' },

  // 5. 怪物与赏金首横版贴图
  enemy_sand_scorpion: { id: 'enemy_sand_scorpion', url: './assets/enemy_scorpion.png', kind: 'single', scale: 1.0 },
  enemy_rogue_turret: { id: 'enemy_rogue_turret', url: './assets/enemy_turret.png', kind: 'single', scale: 1.0 },
  enemy_boom_crawler: { id: 'enemy_boom_crawler', url: './assets/enemy_crawler.png', kind: 'single', scale: 1.0 },
  enemy_bunker_guardian: { id: 'enemy_bunker_guardian', url: './assets/enemy_guardian.png', kind: 'single', scale: 1.0 },
  enemy_headless_fiend: { id: 'enemy_headless_fiend', url: './assets/enemy_headless_fiend.png', kind: 'single', scale: 1.0 },
  enemy_wang_xiaoqiang: { id: 'enemy_wang_xiaoqiang', url: './assets/enemy_wang_xiaoqiang.png', kind: 'single', scale: 1.0 },
  enemy_zhao_kaiming: { id: 'enemy_zhao_kaiming', url: './assets/enemy_zhao_kaiming.png', kind: 'single', scale: 1.0 },
  enemy_kronos_boss: { id: 'enemy_kronos_boss', url: './assets/boss_kronos.png', kind: 'single', scale: 1.0 },

  // 6. 第一章核心剧情人物与诡异物品专属立绘
  portrait_xiaoyu: { id: 'portrait_xiaoyu', url: './assets/portrait_xiaoyu.png', kind: 'single', scale: 1.0 },
  portrait_zhouzheng: { id: 'portrait_zhouzheng', url: './assets/portrait_zhouzheng.png', kind: 'single', scale: 1.0 },
  portrait_skinpaper: { id: 'portrait_skinpaper', url: './assets/portrait_skinpaper.png', kind: 'single', scale: 1.0 },
  portrait_shanshan: { id: 'portrait_shanshan', url: './assets/portrait_shanshan.png', kind: 'single', scale: 1.0 },
  portrait_wangxiaoming: { id: 'portrait_wangxiaoming', url: './assets/portrait_wangxiaoming.png', kind: 'single', scale: 1.0 },
  portrait_fengquan: { id: 'portrait_fengquan', url: './assets/portrait_fengquan.png', kind: 'single', scale: 1.0 },
  portrait_zhanghan: { id: 'portrait_zhanghan', url: './assets/portrait_zhanghan.png', kind: 'single', scale: 1.0 },
  portrait_zhangwei: { id: 'portrait_zhangwei', url: './assets/portrait_zhangwei.png', kind: 'single', scale: 1.0 },

  // 7. 第一章（前300章五幕长篇）8张全屏高清剧情 CG (960x540)
  cg_ghost_eye: { id: 'cg_ghost_eye', url: './assets/cg_ghost_eye.png', kind: 'single' },
  cg_skin_paper: { id: 'cg_skin_paper', url: './assets/cg_skin_paper.png', kind: 'single' },
  cg_furen_mall: { id: 'cg_furen_mall', url: './assets/cg_furen_mall.png', kind: 'single' },
  cg_huanggang_coffin: { id: 'cg_huanggang_coffin', url: './assets/cg_huanggang_coffin.png', kind: 'single' },
  cg_ghost_bus: { id: 'cg_ghost_bus', url: './assets/cg_ghost_bus.png', kind: 'single' },
  cg_xiaoqiang_club: { id: 'cg_xiaoqiang_club', url: './assets/cg_xiaoqiang_club.png', kind: 'single' },
  cg_hanging_revival: { id: 'cg_hanging_revival', url: './assets/cg_hanging_revival.png', kind: 'single' },
  cg_five_sec_plan: { id: 'cg_five_sec_plan', url: './assets/cg_five_sec_plan.png', kind: 'single' },
};

/**
 * 战车部件视觉挂点配置表（可在游戏内按 F2 呼出可视化挂点调试器实时拖动校准！）
 */
export const TANK_VISUAL_MANIFEST: Record<string, TankVisualConfig> = {
  azure_wolf: {
    hullAsset: 'tank_hull_wolf',
    scale: 0.62,
    mainGunOffset: { x: 14, y: 45 },
    heavyGunOffset: { x: 16, y: 34 },
    subGunOffset: { x: 38, y: 66 },
    sePodOffset: { x: 128, y: 16 },
    muzzleOffset: { x: 12, y: 53 },
  },
  sand_bison: {
    hullAsset: 'tank_hull_bison',
    scale: 0.58,
    mainGunOffset: { x: -20, y: 20 },
    heavyGunOffset: { x: -22, y: 8 },
    subGunOffset: { x: -16, y: 80 },
    sePodOffset: { x: 146, y: 6 },
    muzzleOffset: { x: -20, y: 30 },
  },
  red_wasp: {
    hullAsset: 'tank_hull_wasp',
    scale: 0.62,
    mainGunOffset: { x: 18, y: 38 },
    heavyGunOffset: { x: 16, y: 26 },
    subGunOffset: { x: 6, y: 72 },
    sePodOffset: { x: 118, y: 25 },
    muzzleOffset: { x: 16, y: 46 },
  },
};

/**
 * 外部音频文件覆盖表：填入 .mp3 / .ogg / .wav 路径后将自动替代内置芯片合成器对应曲目
 */
export const AUDIO_MANIFEST: Partial<Record<'town' | 'wasteland' | 'battle' | 'boss' | 'victory', string>> = {
  // town: './assets/bgm_town.ogg',
  // wasteland: './assets/bgm_wasteland.ogg',
  // battle: './assets/bgm_battle.ogg',
  // boss: './assets/bgm_boss.ogg',
};
