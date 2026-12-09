import type { BattleBgId, MapId } from '../types.ts';

export const TILE_SIZE = 40;

export type TileKind =
  | 'sand' // Eerie Dachang City 青黑色阴霾郊野 / Mist ground
  | 'road' // Urban weathered asphalt highway
  | 'rock' // Dark urban rubble / Fog blockade
  | 'wall' // Gold-lined safe house / School / Ancient brick wall
  | 'roof_red' // Crimson tile / Warning roof
  | 'roof_blue' // Golden-steel safe house roof
  | 'floor' // Indoor tile floor
  | 'water' // Eerie dark ghost-lake / pond
  | 'cactus' // Withered bone tree / Red streetlamp
  | 'gate'
  | 'stairs_down'
  | 'stairs_up'
  | 'chest' // Golden containment box!
  | 'vending' // Red/White Ghost Candle & Supply Dispenser
  | 'bollard'
  | 'warp_pad' // Crimson Ghost Domain Warp Portal!
  | 'altar_paper' // Safe House Human-Skin Paper / Bronze Mirror Altar!
  | 'coffin' // Huanggang Village Vermilion Ghost Coffin (血色鬼棺)!
  | 'desk'; // Classroom Desk / Mourning Tablet / Mall Counter!

export interface MapNpc {
  id: string;
  name: string;
  sprite: 'npc_hunter' | 'npc_mech' | 'npc_doc' | 'npc_bar' | 'npc_wang' | 'npc_zhangwei' | 'lin' | 'rex' | 'bolt';
  x: number;
  y: number;
  visibleFlag?: { flag: string; equals: boolean };
}

export interface MapPortal {
  x: number;
  y: number;
  toMap: MapId;
  toX: number;
  toY: number;
  humanOnly?: boolean;
}

export interface GameMap {
  id: MapId;
  name: string;
  bgm: 'town' | 'wasteland';
  battleBg: BattleBgId;
  isTown?: boolean;
  allowsTank: boolean;
  encounterRate: number;
  encounterPool: string[][];
  width: number;
  height: number;
  tiles: TileKind[][];
  signs: { x: number; y: number; label: string; glowColor: string }[];
  npcs: MapNpc[];
  portals: MapPortal[];
}

const CHAR_TO_TILE: Record<string, TileKind> = {
  '.': 'sand',
  '=': 'road',
  '#': 'rock',
  'W': 'wall',
  'R': 'roof_red',
  'B': 'roof_blue',
  '_': 'floor',
  '~': 'water',
  'T': 'cactus',
  'G': 'gate',
  'D': 'stairs_down',
  'U': 'stairs_up',
  'C': 'chest',
  'V': 'vending',
  'I': 'bollard',
  'P': 'warp_pad',
  'H': 'altar_paper',
  'K': 'coffin',
  'S': 'desk',
};

function parseRows(rows: string[], expectedW: number): TileKind[][] {
  return rows.map((r) => {
    const padded = r.length < expectedW ? r.padEnd(expectedW, '#') : r.slice(0, expectedW);
    return padded.split('').map((ch) => CHAR_TO_TILE[ch] ?? 'sand');
  });
}

// ============================================================================
// 1. 大昌市 · 观江小区黄金安全屋 (rust_anchor) — 24x18
// ============================================================================
const GUANJIANG_SAFEHOUSE_ASCII = [
  '########################',
  '#RRRRRR..BBBBBB..RRRRRR#',
  '#WWWWWW..WWWWWW..WWWWWW#',
  '#W____W..W____W..W____W#',
  '#W____W..W____W..W____W#',
  '#WW__WW..WW__WW..WW__WW#',
  '#..==......==......==..#',
  '#..==================..#',
  '#..==..~~~~..P.......==#',
  '#..==..~~~~..BBBBBB..==#',
  '#..==........WWWWWW..==#',
  '#..==========W_H__W..==#',
  '#..T.....==..W___VW..==#',
  '#........==..WW__WW..==#',
  '#..T.....==============#',
  '#..........==......T...#',
  '##########GGGG##########',
  '##########====##########',
];

// ============================================================================
// 2. 黄岗村 · 鬼棺古祠堂据点 (iron_anvil) — 24x18 (North Gate -> 古村落迷宫!)
// ============================================================================
const HUANGGANG_SHRINE_ASCII = [
  '##########GGGG##########',
  '#BBBBBB..======..BBBBBB#',
  '#WWWWWW..RRRRRR..WWWWWW#',
  '#W____W..WWWWWW..W___PW#',
  '#W____W..W___KW..W____W#',
  '#WW__WW..WW__WW..WW__WW#',
  '#..==......==......==..#',
  '#..==================..#',
  '#..==..............==..#',
  '#..==....======....==..#',
  '#..==....==..==....==..#',
  '#..========..========..#',
  '#........==..==........#',
  '#...T....======....T...#',
  '#..........==..........#',
  '#..........==..........#',
  '##########GGGG##########',
  '##########====##########',
];

// ============================================================================
// 3. 大昌市 · 青黑阴霾死城全域 (wasteland) — 46x34 (连接全部 6 大主线区域!)
// ============================================================================
const DACHANG_HAZE_ASCII = [
  '######GGGG####################################',
  '#.....====..........#......#.................#',
  '#..C....==..........#......#............C....#',
  '#.....T.==..........#......#.................#',
  '#.......==....###..............###...#####...#',
  '#.....####==..###......==......###...#.D.#...#',
  '#.....####.===.........==............#...#...#',
  '#...........===........==......T.....##I##...#',
  '#........T...============================....#',
  '#.....................====...........====....#',
  '#......###............==.............==......#',
  '#......###............==.............==..T...#',
  '#.....................==.............==......#',
  '#...T.................==.............======..#',
  '#...................====.................==..#',
  '#.................====............#####..==..#',
  '#.................==....T.........#.D.#..==..#',
  '#......~~.........==..............#...#..==..#',
  '#......~~.........==..............##I##====..#',
  '#.................==...............===.......#',
  '#....T............==================.........#',
  '#.................==.........................#',
  '#...######........==............######.......#',
  '#...#====#........==.....T......#....#.......#',
  '#...#=G==#........==............#.D..#.......#',
  '#...#=============..............#....#.......#',
  '#.......==========..............##II##.......#',
  '#...............==...............====........#',
  '#.......T.......====================.........#',
  '#...............==...................T.......#',
  '#...............==........C..................#',
  '#...............==...........................#',
  '#..............GGGG..........................#',
  '###############====###########################',
];

// ============================================================================
// 4. 第一幕副本①：大昌七中 · 敲门鬼域教学楼 (bunker_b1) — 24x18
// ============================================================================
const SCHOOL_7_ASCII = [
  'WWWWWWWWWWWWWWWWWWWWWWWW',
  'W______________________W',
  'W__WWWWWW__WWWWWW__WW__W',
  'W__W_S_SW__W_S_CW__WC__W',
  'W__W____W__W____W__W___W',
  'W__WW__WW__WW__WW__WW_WW',
  'W______________________W',
  'W__WWWWWWWW____WWWWWW__W',
  'W__W___T__W____W____W__W',
  'W__W__C___W____W_S__W__W',
  'W__WWWW__WW____WW__WW__W',
  'W______________________W',
  'WWWWWWWW____WWWWWWW____W',
  'W______W____W__________W',
  'W__U___W____W__________W',
  'W______W____W__________W',
  'W______________________W',
  'WWWWWWWWWWWWWWWWWWWWWWWW',
];

// ============================================================================
// 5. 第一幕副本②：福仁商场 · 无头死域迷宫 (furen_mall) — 26x20
// ============================================================================
const FUREN_MALL_ASCII = [
  'WWWWWWWWWWWWWWWWWWWWWWWWWW',
  'W________________________W',
  'W__WWWW____WWWW____WWWW__W',
  'W__WC_W____W__W____W_CW__W',
  'W__WW_W____________W_WW__W',
  'W_____W____S__S____W_____W',
  'W__WWWW____________WWWW__W',
  'W________WWWWWWWW________W',
  'W__S_____W______W_____S__W',
  'W________W__~~__W________W',
  'WWWW__WWWW______WWWW__WWWW',
  'W________________________W',
  'W__WWWWWW________WWWWWW__W',
  'W__W____W________W___SW__W',
  'W__W____W________W____W__W',
  'W__WW__WW________WW__WW__W',
  'W________________________W',
  'WWWWWWWWWW______WWWWWWWWWW',
  'WWWWWWWWWW__U___WWWWWWWWWW',
  'WWWWWWWWWWWWWWWWWWWWWWWWWW',
];

// ============================================================================
// 6. 第二幕副本③：黄岗村 · 荒废遗像古村落 (huanggang_maze) — 28x22
// ============================================================================
const HUANGGANG_MAZE_ASCII = [
  '############################',
  '#..RRRRRR..RRRRRR..RRRRRR..#',
  '#..WWWWWW..WWWWWW..WWWWWW..#',
  '#..W_S__W..W_K__W..W__S_W..#',
  '#..W____W..W____W..W____W..#',
  '#..WW__WW..WW__WW..WW__WW..#',
  '#....==......==......==....#',
  '#....==================....#',
  '#....==..............==....#',
  '#..####..~~......~~..####..#',
  '#..#C....~~..T...~~....C#..#',
  '#..####..............####..#',
  '#....========..========....#',
  '#..........==..==..........#',
  '#..RRRRRR..======..RRRRRR..#',
  '#..WWWWWW....==....WWWWWW..#',
  '#..W_S__W....==....W____W..#',
  '#..WW__WW....==....WW__WW..#',
  '#....========..========....#',
  '#............==............#',
  '############GGGG############',
  '############====############',
];

// ============================================================================
// 7. 第三幕副本④：小强俱乐部 · 地下防空金库 (xiaoqiang_club) — 26x20 (可乘战车突入!)
// ============================================================================
const XIAOQIANG_CLUB_ASCII = [
  '##########################',
  '#WWWWWWWWWWWWWWWWWWWWWWWW#',
  '#W___C______________C___W#',
  '#W________======________W#',
  '#W___WW___======___WW___W#',
  '#W___WW___======___WW___W#',
  '#W________==..==________W#',
  '#WWWW=====......=====WWWW#',
  '#...======......======...#',
  '#...==..==......==..==...#',
  '#...==..==========..==...#',
  '#...==......==......==...#',
  '#...======..==..======...#',
  '#.......==..==..==.......#',
  '#..WW...==========...WW..#',
  '#..WC.......==.......VW..#',
  '#..WW.......==.......WW..#',
  '#...........==...........#',
  '###########GGGG###########',
  '###########====###########',
];

// ============================================================================
// 8. 第四幕副本⑤：民国古宅 · 铜镜荒院 (republic_mansion) — 28x22
// ============================================================================
const REPUBLIC_MANSION_ASCII = [
  'WWWWWWWWWWWWWWWWWWWWWWWWWWWW',
  'W____RRRRRRRRRRRRRRRRRR____W',
  'W____WWWWWWWWWWWWWWWWWW____W',
  'W____W___C___H____C___W____W',
  'W____W________________W____W',
  'W____WWWWWWW____WWWWWWW____W',
  'W__________________________W',
  'W___T____~~~____~~~____T___W',
  'W________~~~____~~~________W',
  'W__WWWW______________WWWW__W',
  'W__W_SW____WWWWWW____WS_W__W',
  'W__W__W____W____W____W__W__W',
  'W__WW_W____W_C__W____W_WW__W',
  'W__________WW__WW__________W',
  'W____T________________T____W',
  'W________WWWW__WWWW________W',
  'W________W________W________W',
  'W________W________W________W',
  'W________WWWW__WWWW________W',
  'W____________U_____________W',
  'WWWWWWWWWWWW____WWWWWWWWWWWW',
  'WWWWWWWWWWWWWWWWWWWWWWWWWWWW',
];

export const MAPS: Record<MapId, GameMap> = {
  rust_anchor: {
    id: 'rust_anchor',
    name: '大昌市 · 观江小区黄金安全屋',
    bgm: 'town',
    battleBg: 'desert',
    isTown: true,
    allowsTank: true,
    encounterRate: 0,
    encounterPool: [],
    width: 24,
    height: 18,
    tiles: parseRows(GUANJIANG_SAFEHOUSE_ASCII, 24),
    signs: [
      { x: 4, y: 2, label: '刑警联络处', glowColor: '#ff5242' },
      { x: 12, y: 2, label: '黄金重工室', glowColor: '#ffd857' },
      { x: 20, y: 2, label: '民国鬼镜室', glowColor: '#6ceeff' },
      { x: 16, y: 10, label: '人皮纸密室', glowColor: '#ff9442' },
      { x: 13, y: 8, label: '鬼域红门', glowColor: '#ff3b3b' },
    ],
    npcs: [
      { id: 'hunter_clerk', name: '接线员 刘小雨', sprite: 'npc_hunter', x: 4, y: 3 },
      { id: 'garage_jack', name: '黄金军械官', sprite: 'npc_mech', x: 12, y: 3 },
      { id: 'doc_russell', name: '鬼镜看守人', sprite: 'npc_doc', x: 20, y: 3 },
      { id: 'bartender', name: '张显贵 (阿伟他爸)', sprite: 'npc_bar', x: 16, y: 12 },
      {
        id: 'shanshan_safe',
        name: '王珊珊 (鬼奴印)',
        sprite: 'npc_doc',
        x: 6,
        y: 8,
        visibleFlag: { flag: 'furenCleared', equals: true },
      },
      {
        id: 'prof_wang_npc',
        name: '王小明 教授(总部顾问)',
        sprite: 'npc_wang',
        x: 14,
        y: 12,
        visibleFlag: { flag: 'coffinInspected', equals: true },
      },
      {
        id: 'zhang_wei_npc',
        name: '张伟 (阿伟·金主死党)',
        sprite: 'npc_zhangwei',
        x: 11,
        y: 8,
      },
    ],
    portals: [
      { x: 10, y: 17, toMap: 'wasteland', toX: 16, toY: 31 },
      { x: 11, y: 17, toMap: 'wasteland', toX: 16, toY: 31 },
      { x: 12, y: 17, toMap: 'wasteland', toX: 17, toY: 31 },
      { x: 13, y: 17, toMap: 'wasteland', toX: 17, toY: 31 },
    ],
  },

  iron_anvil: {
    id: 'iron_anvil',
    name: '黄岗村 · 鬼棺古祠堂',
    bgm: 'town',
    battleBg: 'mansion',
    isTown: true,
    allowsTank: true,
    encounterRate: 0,
    encounterPool: [],
    width: 24,
    height: 18,
    tiles: parseRows(HUANGGANG_SHRINE_ASCII, 24),
    signs: [
      { x: 4, y: 2, label: '鬼棺改造祠', glowColor: '#ffd857' },
      { x: 12, y: 2, label: '血色鬼棺殿', glowColor: '#ff5242' },
      { x: 12, y: 0, label: '▲ 荒废古村', glowColor: '#6ceeff' },
      { x: 20, y: 2, label: '鬼域折跃门', glowColor: '#ff3b3b' },
    ],
    npcs: [
      { id: 'chassis_master', name: '守祠匠人 黄伯', sprite: 'npc_mech', x: 4, y: 4 },
      { id: 'rental_dealer', name: '鬼车引路人', sprite: 'npc_hunter', x: 9, y: 7 },
      { id: 'warp_operator', name: '红信信使', sprite: 'npc_doc', x: 19, y: 4 },
    ],
    portals: [
      { x: 10, y: 0, toMap: 'huanggang_maze', toX: 13, toY: 19 },
      { x: 11, y: 0, toMap: 'huanggang_maze', toX: 13, toY: 19 },
      { x: 12, y: 0, toMap: 'huanggang_maze', toX: 14, toY: 19 },
      { x: 13, y: 0, toMap: 'huanggang_maze', toX: 14, toY: 19 },
      { x: 10, y: 17, toMap: 'wasteland', toX: 7, toY: 2 },
      { x: 11, y: 17, toMap: 'wasteland', toX: 7, toY: 2 },
      { x: 12, y: 17, toMap: 'wasteland', toX: 8, toY: 2 },
      { x: 13, y: 17, toMap: 'wasteland', toX: 8, toY: 2 },
    ],
  },

  wasteland: {
    id: 'wasteland',
    name: '大昌市 · 青黑阴霾死城',
    bgm: 'wasteland',
    battleBg: 'desert',
    allowsTank: true,
    encounterRate: 0.072,
    encounterPool: [
      ['sand_scorpion', 'sand_scorpion'],
      ['rogue_turret', 'sand_scorpion'],
      ['boom_crawler', 'sand_scorpion'],
      ['boom_crawler', 'boom_crawler'],
      ['rogue_turret', 'boom_crawler', 'sand_scorpion'],
    ],
    width: 46,
    height: 34,
    tiles: parseRows(DACHANG_HAZE_ASCII, 46),
    signs: [
      { x: 18, y: 31, label: '观江小区 ▼', glowColor: '#ffd857' },
      { x: 9, y: 2, label: '▲ 黄岗村', glowColor: '#ff5242' },
      { x: 35, y: 27, label: '大昌七中(第1幕)', glowColor: '#6ceeff' },
      { x: 36, y: 19, label: '福仁商场(第1幕)', glowColor: '#ff9cf5' },
      { x: 6, y: 26, label: '小强俱乐部(第3幕)', glowColor: '#ffb84d' },
      { x: 38, y: 8, label: '民国古宅(第4幕)', glowColor: '#7af5e6' },
      { x: 23, y: 4, label: '⚠ 饿死鬼死城核心', glowColor: '#ff2e44' },
    ],
    npcs: [
      {
        id: 'highway_scout',
        name: '幸存特勤警员',
        sprite: 'npc_hunter',
        x: 20,
        y: 26,
      },
    ],
    portals: [
      // Northwest -> 黄岗村古祠堂
      { x: 6, y: 0, toMap: 'iron_anvil', toX: 11, toY: 16 },
      { x: 7, y: 0, toMap: 'iron_anvil', toX: 11, toY: 16 },
      { x: 8, y: 0, toMap: 'iron_anvil', toX: 12, toY: 16 },
      { x: 9, y: 0, toMap: 'iron_anvil', toX: 12, toY: 16 },
      // South -> 观江安全屋
      { x: 15, y: 32, toMap: 'rust_anchor', toX: 11, toY: 16 },
      { x: 16, y: 32, toMap: 'rust_anchor', toX: 11, toY: 16 },
      { x: 17, y: 32, toMap: 'rust_anchor', toX: 12, toY: 16 },
      { x: 18, y: 32, toMap: 'rust_anchor', toX: 12, toY: 16 },
      { x: 15, y: 33, toMap: 'rust_anchor', toX: 11, toY: 16 },
      { x: 16, y: 33, toMap: 'rust_anchor', toX: 11, toY: 16 },
      { x: 17, y: 33, toMap: 'rust_anchor', toX: 12, toY: 16 },
      { x: 18, y: 33, toMap: 'rust_anchor', toX: 12, toY: 16 },
      // Southeast -> 大昌七中 (bunker_b1)
      { x: 34, y: 24, toMap: 'bunker_b1', toX: 4, toY: 14, humanOnly: true },
      // East-Central -> 福仁商场 (furen_mall)
      { x: 36, y: 16, toMap: 'furen_mall', toX: 12, toY: 16, humanOnly: true },
      // Southwest -> 小强俱乐部防空金库 (xiaoqiang_club, vehicles allowed!)
      { x: 6, y: 24, toMap: 'xiaoqiang_club', toX: 12, toY: 17 },
      // Northeast -> 民国古宅荒院 (republic_mansion)
      { x: 39, y: 5, toMap: 'republic_mansion', toX: 13, toY: 18, humanOnly: true },
    ],
  },

  bunker_b1: {
    id: 'bunker_b1',
    name: '大昌七中 · 敲门鬼域教学楼',
    bgm: 'wasteland',
    battleBg: 'bunker',
    allowsTank: false,
    encounterRate: 0.068,
    encounterPool: [
      ['sand_scorpion'],
      ['sand_scorpion', 'sand_scorpion'],
      ['boom_crawler'],
    ],
    width: 24,
    height: 18,
    tiles: parseRows(SCHOOL_7_ASCII, 24),
    signs: [
      { x: 5, y: 2, label: '高三(七)班', glowColor: '#ff5242' },
      { x: 13, y: 2, label: '方镜逃亡点', glowColor: '#ff9cf5' },
      { x: 6, y: 7, label: '白骨树中庭', glowColor: '#6ceeff' },
      { x: 18, y: 12, label: '校内停车坪', glowColor: '#ffd857' },
    ],
    npcs: [
      {
        id: 'zhou_zheng_npc',
        name: '濒死刑警 周正',
        sprite: 'npc_hunter',
        x: 5,
        y: 4,
        visibleFlag: { flag: 'zhouMemorialSeen', equals: false },
      },
      {
        id: 'fang_jing_npc',
        name: '同班同学 方镜(遗骸)',
        sprite: 'npc_bar',
        x: 12,
        y: 4,
        visibleFlag: { flag: 'fangJingChecked', equals: false },
      },
    ],
    portals: [{ x: 3, y: 14, toMap: 'wasteland', toX: 34, toY: 27 }],
  },

  furen_mall: {
    id: 'furen_mall',
    name: '福仁商场 · 无头黑影死域',
    bgm: 'wasteland',
    battleBg: 'bunker',
    allowsTank: false,
    encounterRate: 0.072,
    encounterPool: [
      ['rogue_turret'],
      ['rogue_turret', 'sand_scorpion'],
      ['boom_crawler', 'sand_scorpion'],
    ],
    width: 26,
    height: 20,
    tiles: parseRows(FUREN_MALL_ASCII, 26),
    signs: [
      { x: 6, y: 12, label: '试衣间避难处', glowColor: '#6ceeff' },
      { x: 20, y: 12, label: '商场监控总闸', glowColor: '#ffd857' },
      { x: 13, y: 2, label: '⚠ 三楼假人中庭', glowColor: '#ff3b4e' },
    ],
    npcs: [
      {
        id: 'furen_shanshan',
        name: '被困少女 王珊珊',
        sprite: 'npc_doc',
        x: 5,
        y: 14,
        visibleFlag: { flag: 'furenCleared', equals: false },
      },
      {
        id: 'mall_switch_npc',
        name: '商场配电总控台',
        sprite: 'npc_mech',
        x: 19,
        y: 14,
      },
    ],
    portals: [
      { x: 11, y: 18, toMap: 'wasteland', toX: 36, toY: 19 },
      { x: 12, y: 18, toMap: 'wasteland', toX: 36, toY: 19 },
      { x: 13, y: 18, toMap: 'wasteland', toX: 36, toY: 19 },
    ],
  },

  huanggang_maze: {
    id: 'huanggang_maze',
    name: '黄岗村 · 荒废遗像古村落',
    bgm: 'wasteland',
    battleBg: 'mansion',
    allowsTank: true,
    encounterRate: 0.072,
    encounterPool: [
      ['sand_scorpion', 'boom_crawler'],
      ['rogue_turret', 'boom_crawler'],
      ['sand_scorpion', 'sand_scorpion', 'rogue_turret'],
    ],
    width: 28,
    height: 22,
    tiles: parseRows(HUANGGANG_MAZE_ASCII, 28),
    signs: [
      { x: 6, y: 2, label: '西侧黑白遗像堂', glowColor: '#e8f0ff' },
      { x: 14, y: 2, label: '村北古棺祭坛', glowColor: '#ff3b4e' },
      { x: 22, y: 2, label: '东侧黑白遗像堂', glowColor: '#e8f0ff' },
      { x: 6, y: 15, label: '鬼血严力藏身屋', glowColor: '#ffd857' },
    ],
    npcs: [
      {
        id: 'yan_li_npc',
        name: '濒死驭鬼者 严力',
        sprite: 'npc_bar',
        x: 6,
        y: 16,
        visibleFlag: { flag: 'yanLiMet', equals: false },
      },
      {
        id: 'mourning_west',
        name: '西宅黑白遗像龛',
        sprite: 'npc_doc',
        x: 6,
        y: 4,
      },
      {
        id: 'mourning_east',
        name: '东宅黑白遗像龛',
        sprite: 'npc_doc',
        x: 21,
        y: 4,
      },
    ],
    portals: [
      { x: 12, y: 21, toMap: 'iron_anvil', toX: 11, toY: 1 },
      { x: 13, y: 21, toMap: 'iron_anvil', toX: 11, toY: 1 },
      { x: 14, y: 21, toMap: 'iron_anvil', toX: 12, toY: 1 },
      { x: 15, y: 21, toMap: 'iron_anvil', toX: 12, toY: 1 },
    ],
  },

  xiaoqiang_club: {
    id: 'xiaoqiang_club',
    name: '小强俱乐部 · 地下防空金库',
    bgm: 'wasteland',
    battleBg: 'bunker',
    allowsTank: true,
    encounterRate: 0.072,
    encounterPool: [
      ['rogue_turret', 'boom_crawler'],
      ['boom_crawler', 'boom_crawler', 'sand_scorpion'],
      ['rogue_turret', 'rogue_turret'],
    ],
    width: 26,
    height: 20,
    tiles: parseRows(XIAOQIANG_CLUB_ASCII, 26),
    signs: [
      { x: 13, y: 12, label: '俱乐部重装车道', glowColor: '#ffd857' },
      { x: 13, y: 2, label: '⚠ 俱乐部核心金库', glowColor: '#ff3b4e' },
    ],
    npcs: [
      {
        id: 'recruit_zhanghan_npc',
        name: '俱乐部驭鬼者 张韩',
        sprite: 'rex',
        x: 13,
        y: 16,
        visibleFlag: { flag: 'rexRecruited', equals: false },
      },
      {
        id: 'ye_feng_npc',
        name: '俱乐部打手 叶枫',
        sprite: 'npc_hunter',
        x: 13,
        y: 10,
        visibleFlag: { flag: 'yeFengDefeated', equals: false },
      },
    ],
    portals: [
      { x: 11, y: 19, toMap: 'wasteland', toX: 6, toY: 25 },
      { x: 12, y: 19, toMap: 'wasteland', toX: 6, toY: 25 },
      { x: 13, y: 19, toMap: 'wasteland', toX: 7, toY: 25 },
      { x: 14, y: 19, toMap: 'wasteland', toX: 7, toY: 25 },
    ],
  },

  republic_mansion: {
    id: 'republic_mansion',
    name: '民国古宅 · 铜镜鬼绳荒院',
    bgm: 'wasteland',
    battleBg: 'mansion',
    allowsTank: false,
    encounterRate: 0.075,
    encounterPool: [
      ['boom_crawler', 'boom_crawler'],
      ['rogue_turret', 'boom_crawler'],
      ['boom_crawler', 'sand_scorpion', 'rogue_turret'],
    ],
    width: 28,
    height: 22,
    tiles: parseRows(REPUBLIC_MANSION_ASCII, 28),
    signs: [
      { x: 14, y: 15, label: '民国前庭影壁', glowColor: '#7af5e6' },
      { x: 14, y: 9, label: '百衲寿衣偏厅', glowColor: '#ffd857' },
      { x: 14, y: 2, label: '⚠ 铜镜鬼绳主堂', glowColor: '#ff2e44' },
    ],
    npcs: [
      {
        id: 'mansion_caretaker_note',
        name: '民国驭鬼者手札',
        sprite: 'npc_doc',
        x: 13,
        y: 17,
      },
    ],
    portals: [
      { x: 13, y: 19, toMap: 'wasteland', toX: 39, toY: 8 },
      { x: 12, y: 20, toMap: 'wasteland', toX: 39, toY: 8 },
      { x: 13, y: 20, toMap: 'wasteland', toX: 39, toY: 8 },
      { x: 14, y: 20, toMap: 'wasteland', toX: 39, toY: 8 },
      { x: 15, y: 20, toMap: 'wasteland', toX: 39, toY: 8 },
    ],
  },
};

export function isTileWalkable(tile: TileKind, mounted: boolean): boolean {
  if (
    tile === 'rock' ||
    tile === 'wall' ||
    tile === 'roof_red' ||
    tile === 'roof_blue' ||
    tile === 'water' ||
    tile === 'cactus' ||
    tile === 'vending' ||
    tile === 'altar_paper' ||
    tile === 'coffin' ||
    tile === 'desk'
  ) {
    return false;
  }
  if (mounted && (tile === 'bollard' || tile === 'stairs_down')) {
    return false;
  }
  return true;
}

const tileBakeCache = new Map<string, HTMLCanvasElement>();

function pseudoRand(seed: number): number {
  const x = Math.sin(seed * 12.9898 + 78.233) * 43758.5453;
  return x - Math.floor(x);
}

function getBakedStaticTile(tile: TileKind, variant: number, indoorBunker: boolean): HTMLCanvasElement {
  const key = `${tile}_${variant}_${indoorBunker ? 1 : 0}`;
  const hit = tileBakeCache.get(key);
  if (hit) return hit;

  const S = TILE_SIZE;
  const c = document.createElement('canvas');
  c.width = S;
  c.height = S;
  const g = c.getContext('2d')!;

  const drawHazeGround = () => {
    g.fillStyle = '#24303c';
    g.fillRect(0, 0, S, S);
    const tones = ['#1d2732', '#2d3d4b', '#1a232d', '#334657'];
    for (let py = 0; py < S; py += 2) {
      const wave = Math.sin((py + variant * 7) * 0.25) * 4;
      for (let px = 0; px < S; px += 2) {
        const r = pseudoRand(px * 31 + py * 17 + variant * 101);
        if (r > 0.76) {
          g.fillStyle = tones[Math.floor(r * 16) % tones.length];
          g.fillRect(px, py, 2, 2);
        } else if (Math.abs(((px + wave + py * 0.4) % 14) - 7) < 1.3) {
          g.fillStyle = '#1f2b36';
          g.fillRect(px, py, 2, 2);
        }
      }
    }
    if (variant % 3 === 0) {
      const rx = 8 + ((variant * 7) % 22);
      const ry = 10 + ((variant * 11) % 20);
      g.fillStyle = '#151c24';
      g.fillRect(rx, ry + 2, 6, 2);
      g.fillStyle = '#3b4e5e';
      g.fillRect(rx, ry, 6, 2);
    }
  };

  const drawFloorBase = () => {
    g.fillStyle = '#303446';
    g.fillRect(0, 0, S, S);
    g.fillStyle = '#242736';
    g.fillRect(0, S - 2, S, 2);
    g.fillRect(S - 2, 0, 2, S);
    g.fillStyle = '#40465e';
    g.fillRect(2, 2, S - 4, 2);
    g.fillRect(2, 2, 2, S - 4);
    g.fillStyle = indoorBunker ? '#525b75' : '#c9a246';
    g.fillRect(4, 4, 2, 2);
    g.fillRect(S - 6, 4, 2, 2);
    g.fillRect(4, S - 6, 2, 2);
    g.fillRect(S - 6, S - 6, 2, 2);
  };

  switch (tile) {
    case 'sand':
      drawHazeGround();
      break;
    case 'road': {
      g.fillStyle = '#353845';
      g.fillRect(0, 0, S, S);
      for (let py = 0; py < S; py += 2) {
        for (let px = 0; px < S; px += 2) {
          const r = pseudoRand(px * 19 + py * 43 + variant * 59);
          if (r > 0.74) {
            g.fillStyle = r > 0.88 ? '#454959' : '#292c38';
            g.fillRect(px, py, 2, 2);
          }
        }
      }
      g.fillStyle = '#4c5466';
      g.fillRect(0, 0, S, 2);
      g.fillRect(0, S - 2, S, 2);
      if (variant % 2 === 0) {
        g.fillStyle = '#d4a642';
        g.fillRect(10, 18, 20, 4);
      }
      break;
    }
    case 'floor':
      drawFloorBase();
      break;
    case 'rock': {
      drawHazeGround();
      g.fillStyle = 'rgba(0,0,0,0.45)';
      g.fillRect(2, 6, 36, 34);
      g.fillStyle = '#181f29';
      g.fillRect(2, 4, 36, 32);
      g.fillStyle = '#2d3b4d';
      g.fillRect(4, 6, 32, 26);
      g.fillStyle = '#3f5269';
      g.fillRect(6, 6, 26, 9);
      g.fillStyle = '#58728f';
      g.fillRect(8, 6, 18, 3);
      break;
    }
    case 'wall': {
      if (indoorBunker) {
        g.fillStyle = '#9aa3b2';
        g.fillRect(0, 0, S, 22);
        g.fillStyle = '#b4bdcc';
        g.fillRect(0, 2, S, 3);
        g.fillStyle = '#2d4a43';
        g.fillRect(0, 22, S, 18);
        g.fillStyle = '#1e332e';
        g.fillRect(0, 22, S, 2);
        g.fillRect(0, 38, S, 2);
        if (variant % 3 === 0) {
          g.fillStyle = '#6e2028';
          g.fillRect(14, 9, 3, 7);
          g.fillRect(12, 11, 7, 2);
        }
      } else {
        g.fillStyle = '#1b1e29';
        g.fillRect(0, 0, S, S);
        for (let row = 0; row < 4; row++) {
          const wy = row * 10;
          const offset = (row % 2) * 10;
          g.fillStyle = '#3f465c';
          g.fillRect(0, wy + 1, S, 8);
          g.fillStyle = '#5c6682';
          g.fillRect(0, wy + 1, S, 2);
          g.fillStyle = '#2b3040';
          g.fillRect(0, wy + 7, S, 2);
          g.fillStyle = '#1b1e29';
          g.fillRect(offset + 8, wy, 2, 10);
          g.fillRect((offset + 28) % S, wy, 2, 10);
        }
        g.fillStyle = '#cfa036';
        g.fillRect(0, 19, S, 2);
        if (variant % 2 === 0) {
          g.fillStyle = '#141620';
          g.fillRect(13, 6, 14, 10);
          g.fillStyle = '#ffd875';
          g.fillRect(15, 8, 10, 6);
        }
      }
      break;
    }
    case 'roof_red':
    case 'roof_blue': {
      const dark = tile === 'roof_red' ? '#591a1e' : '#5e4718';
      const mid = tile === 'roof_red' ? '#8f2930' : '#9c7828';
      const hi = tile === 'roof_red' ? '#c43e45' : '#cfa23a';
      const spec = tile === 'roof_red' ? '#eb6c70' : '#f5cf6e';
      g.fillStyle = dark;
      g.fillRect(0, 0, S, S);
      for (let x = 0; x < S; x += 8) {
        g.fillStyle = mid;
        g.fillRect(x + 1, 0, 6, S - 4);
        g.fillStyle = hi;
        g.fillRect(x + 2, 0, 3, S - 5);
        g.fillStyle = spec;
        g.fillRect(x + 2, 2, 2, 8);
      }
      g.fillStyle = '#171822';
      g.fillRect(0, S - 5, S, 5);
      break;
    }
    case 'cactus': {
      drawHazeGround();
      if (variant % 2 === 0) {
        g.fillStyle = 'rgba(0,0,0,0.45)';
        g.fillRect(14, 34, 14, 4);
        g.fillStyle = '#252a38';
        g.fillRect(18, 6, 4, 30);
        g.fillRect(18, 6, 11, 3);
        g.fillStyle = '#4f5870';
        g.fillRect(19, 7, 1, 28);
        g.fillStyle = 'rgba(255, 48, 62, 0.35)';
        g.fillRect(22, 7, 12, 10);
        g.fillStyle = '#ff3846';
        g.fillRect(25, 9, 6, 4);
        g.fillStyle = '#ffd6d6';
        g.fillRect(26, 10, 4, 2);
      } else {
        g.fillStyle = 'rgba(0,0,0,0.4)';
        g.fillRect(10, 34, 22, 4);
        g.fillStyle = '#b8b2c2';
        g.fillRect(17, 9, 6, 26);
        g.fillRect(9, 14, 9, 4);
        g.fillRect(22, 11, 9, 4);
        g.fillStyle = '#e8e4f0';
        g.fillRect(18, 10, 2, 24);
        g.fillStyle = '#ff2838';
        g.fillRect(10, 11, 4, 4);
        g.fillRect(27, 8, 4, 4);
        g.fillStyle = '#ffffff';
        g.fillRect(11, 12, 1, 2);
      }
      break;
    }
    case 'gate': {
      g.fillStyle = '#353845';
      g.fillRect(0, 0, S, S);
      g.fillStyle = '#1e202b';
      g.fillRect(0, 12, S, 16);
      for (let x = 0; x < S; x += 10) {
        g.fillStyle = '#e8b948';
        g.fillRect(x, 14, 6, 12);
      }
      break;
    }
    case 'bollard': {
      g.fillStyle = '#353845';
      g.fillRect(0, 0, S, S);
      g.fillStyle = '#1e222e';
      g.fillRect(13, 8, 14, 25);
      g.fillStyle = '#d9a83b';
      g.fillRect(15, 10, 10, 21);
      g.fillStyle = '#c93434';
      g.fillRect(15, 16, 10, 6);
      break;
    }
    case 'stairs_down':
    case 'stairs_up': {
      drawFloorBase();
      g.fillStyle = '#12141e';
      g.fillRect(5, 5, 30, 30);
      for (let i = 0; i < 5; i++) {
        g.fillStyle = i % 2 === 0 ? '#626d87' : '#434b61';
        g.fillRect(7 + i * 2, 7 + i * 5, 26 - i * 4, 4);
      }
      g.fillStyle = '#ff4747';
      g.fillRect(30, 6, 4, 4);
      break;
    }
    case 'vending': {
      drawFloorBase();
      g.fillStyle = '#3d2c14';
      g.fillRect(7, 3, 26, 33);
      g.fillStyle = '#b88c32';
      g.fillRect(9, 5, 22, 29);
      g.fillStyle = '#1c1824';
      g.fillRect(11, 7, 18, 13);
      g.fillStyle = '#ff3b3b';
      g.fillRect(14, 10, 4, 8);
      g.fillStyle = '#f2f5ff';
      g.fillRect(22, 10, 4, 8);
      g.fillStyle = '#ffd866';
      g.fillRect(15, 8, 2, 2);
      g.fillRect(23, 8, 2, 2);
      break;
    }
    case 'altar_paper': {
      drawFloorBase();
      g.fillStyle = '#4a3618';
      g.fillRect(6, 10, 28, 22);
      g.fillStyle = '#cfa03c';
      g.fillRect(8, 12, 24, 16);
      g.fillStyle = '#b88b68';
      g.fillRect(12, 14, 16, 11);
      g.fillStyle = '#241818';
      g.fillRect(14, 16, 12, 1);
      g.fillRect(14, 19, 10, 1);
      g.fillRect(14, 22, 8, 1);
      break;
    }
    case 'coffin': {
      drawFloorBase();
      g.fillStyle = 'rgba(0,0,0,0.55)';
      g.fillRect(5, 29, 30, 6);
      g.fillStyle = '#3b0e14';
      g.fillRect(6, 8, 28, 23);
      g.fillStyle = '#9e1c28';
      g.fillRect(8, 10, 24, 18);
      g.fillStyle = '#cf2d3a';
      g.fillRect(10, 11, 20, 6);
      g.fillStyle = '#e8dec8';
      g.fillRect(18, 14, 4, 10);
      break;
    }
    case 'desk': {
      drawFloorBase();
      g.fillStyle = 'rgba(0,0,0,0.38)';
      g.fillRect(7, 29, 26, 4);
      g.fillStyle = '#5c4028';
      g.fillRect(8, 12, 24, 14);
      g.fillStyle = '#8c6440';
      g.fillRect(9, 13, 22, 9);
      g.fillStyle = '#e6e2d8';
      g.fillRect(13, 15, 7, 5);
      break;
    }
    case 'chest':
    case 'water':
    case 'warp_pad':
      break;
  }

  tileBakeCache.set(key, c);
  return c;
}

export function drawMapTile(
  ctx: CanvasRenderingContext2D,
  tile: TileKind,
  px: number,
  py: number,
  gx: number,
  gy: number,
  animTime: number,
  chestOpened = false,
  indoorBunker = false
): void {
  const S = TILE_SIZE;
  const variant = (gx * 37 + gy * 17) & 7;

  if (tile === 'water') {
    ctx.fillStyle = '#142634';
    ctx.fillRect(px, py, S, S);
    ctx.fillStyle = '#1d394d';
    ctx.fillRect(px + 2, py + 2, S - 4, S - 4);
    const wave = Math.round(Math.sin(animTime * 3.0 + gx * 0.9 + gy * 0.6) * 4);
    ctx.fillStyle = '#467d99';
    ctx.fillRect(px + 6 + wave, py + 9, 14, 3);
    ctx.fillRect(px + 16 - wave, py + 25, 12, 3);
    return;
  }

  if (tile === 'warp_pad') {
    const base = getBakedStaticTile('floor', variant, true);
    ctx.drawImage(base, px, py);
    const pulse = 0.65 + 0.35 * Math.sin(animTime * 5.5);
    ctx.save();
    ctx.strokeStyle = `rgba(255, 58, 68, ${pulse})`;
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(px + S / 2, py + S / 2, 13, 0, Math.PI * 2);
    ctx.stroke();
    ctx.fillStyle = `rgba(255, 96, 108, ${pulse * 0.72})`;
    ctx.beginPath();
    ctx.arc(px + S / 2, py + S / 2, 6, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
    return;
  }

  if (tile === 'chest') {
    const base = getBakedStaticTile(indoorBunker ? 'floor' : 'sand', variant, indoorBunker);
    ctx.drawImage(base, px, py);
    ctx.fillStyle = 'rgba(0,0,0,0.45)';
    ctx.fillRect(px + 6, py + 31, 28, 5);
    ctx.fillStyle = '#241c12';
    ctx.fillRect(px + 6, py + 10, 28, 22);
    ctx.fillStyle = chestOpened ? '#59554d' : '#cfa036';
    ctx.fillRect(px + 8, py + (chestOpened ? 15 : 12), 24, chestOpened ? 15 : 18);
    ctx.fillStyle = chestOpened ? '#757066' : '#ffe278';
    ctx.fillRect(px + 8, py + (chestOpened ? 15 : 12), 24, 4);
    ctx.fillStyle = '#8f2424';
    ctx.fillRect(px + 18, py + 18, 4, 6);
    return;
  }

  const baked = getBakedStaticTile(tile, variant, indoorBunker);
  ctx.drawImage(baked, px, py);
}
