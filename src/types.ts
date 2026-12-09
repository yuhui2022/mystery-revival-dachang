// Core Framework Type Definitions — Iron Echoes Engine

export type Direction = 'up' | 'down' | 'left' | 'right';
export type MapId =
  | 'rust_anchor'
  | 'iron_anvil'
  | 'wasteland'
  | 'bunker_b1'
  | 'furen_mall'
  | 'huanggang_maze'
  | 'xiaoqiang_club'
  | 'republic_mansion';
export type BattleBgId = 'desert' | 'bunker' | 'mansion';
export type CgFxKind = 'crimson' | 'candle' | 'mist' | 'sparks' | 'mirror';
export type CharacterId = 'kain' | 'lin' | 'rex' | 'bolt';
export type HumanClass = 'hunter' | 'mechanic' | 'soldier' | 'dog';
export type TankPartSlot = 'engine' | 'cUnit' | 'mainGun' | 'subGun' | 'se';
export type MountHoleType = 'mainGun' | 'subGun' | 'se' | 'sealed';

export type SpecialShellId = 'ap_shell' | 'cement_shell' | 'napalm_shell' | 'smoke_shell';
export type TankPaintId = 'default' | 'crimson_eye' | 'abyss_cyan' | 'obsidian_gold' | 'pale_bone';

export type AnimStyle =
  | 'pistol_triple'
  | 'rifle_burst'
  | 'wrench_smash'
  | 'soldier_combo'
  | 'dog_fang'
  | 'grenade_arc'
  | 'repair_beam'
  | 'cannon_ap'
  | 'cannon_heavy'
  | 'shell_cement'
  | 'shell_napalm'
  | 'shell_smoke'
  | 'mg_vulcan'
  | 'se_missiles'
  | 'all_out_salvo';

// ==================== Asset & Sprite Sheet Manifest Types ====================

export interface SpriteAnimClip {
  frames: number[]; // Frame indices in row-major order on a grid spritesheet
  fps: number;
  loop?: boolean;
}

export interface SpriteManifestEntry {
  id: string;
  url: string;
  /** 'single' = static PNG; 'sheet' = grid spritesheet sliced by cols x rows */
  kind: 'single' | 'sheet';
  cols?: number;
  rows?: number;
  scale?: number;
  offsetX?: number;
  offsetY?: number;
  /** Optional named animation clips when kind === 'sheet' */
  clips?: Record<string, SpriteAnimClip>;
}

export interface TankVisualConfig {
  hullAsset: string;
  scale: number;
  mainGunOffset: { x: number; y: number };
  heavyGunOffset: { x: number; y: number };
  subGunOffset: { x: number; y: number };
  sePodOffset: { x: number; y: number };
  muzzleOffset: { x: number; y: number };
}

// ==================== Party, Class & Equipment Types ====================

export interface HumanEquip {
  id: string;
  name: string;
  slot: 'weapon' | 'armor' | 'relic';
  atk: number;
  def: number;
  driveBonus?: number;
  speedBonus?: number;
  hpRegen?: number;
  undyingOnce?: boolean;
  anim: AnimStyle;
  price: number;
  desc: string;
  allowedClasses?: HumanClass[];
}

export interface PartyMember {
  id: CharacterId;
  name: string;
  classId: HumanClass;
  roleTitle: string;
  level: number;
  exp: number;
  hp: number;
  maxHp: number;
  baseAtk: number;
  baseDef: number;
  driveSkill: number; // Hunter highest -> boosts tank hit/crit
  repairSkill: number; // Mechanic highest -> boosts field repair
  speed: number;
  isDog: boolean;
  inParty: boolean;
  /** ID of the tank this human is currently driving/riding, or null if on foot */
  assignedTankId: string | null;
  weapon: HumanEquip;
  armor: HumanEquip;
  relic: HumanEquip | null;
}

// ==================== Multi-Tank, Hole Mod & Special Shells ====================

export interface TankPart {
  uid: string;
  id: string;
  name: string;
  slot: TankPartSlot;
  weight: number; // tons
  maxLoad?: number; // engine max load in tons
  atk: number;
  def: number;
  hitBonus: number;
  maxAmmo: number; // -1 for infinite
  ammo: number;
  targetAll: boolean;
  hits: number;
  anim: AnimStyle;
  price: number;
  desc: string;
  damaged: boolean;
}

export interface SpecialShellStock {
  id: SpecialShellId;
  name: string;
  count: number;
  price: number;
  powerMult: number;
  anim: AnimStyle;
  statusEffect?: 'cemented' | 'burning' | 'smoked' | 'pierce';
  desc: string;
}

export interface TankState {
  id: string;
  name: string;
  visualId: string; // Maps to TANK_VISUAL_MANIFEST ('azure_wolf' | 'sand_bison' | 'red_wasp')
  paintId?: TankPaintId;
  unlocked: boolean;
  isRental?: boolean;
  rentalFeeRate?: number; // e.g. 0.10 (10% battle gold share)
  mapId: MapId;
  x: number;
  y: number;
  chassisWeight: number;
  baseDef: number;
  defUpgradeLv: number; // Chassis Defense Modification Level (0..5)
  shellCapUpgradeLv: number; // Special Shell Capacity Level (0..3)
  maxSpecialShells: number;
  /** Customizable Weapon Mount Holes: Hole 1 (Main), Hole 2 (Sub/SE), Hole 3 (SE/Sub/Sealed) */
  holes: [MountHoleType, MountHoleType, MountHoleType];
  sp: number;
  engine: TankPart;
  cUnit: TankPart;
  mainGun: TankPart | null;
  subGun: TankPart | null;
  se: TankPart | null;
  specialShells: Record<SpecialShellId, number>;
  storage: TankPart[];
}

// ==================== Exploration, Buried Items & Bounties ====================

export interface InventoryItem {
  id: string;
  name: string;
  kind: 'heal_human' | 'heal_party' | 'repair_tank' | 'grenade' | 'gold_seal' | 'candle_ward' | 'ammo_pack' | 'detector';
  power: number;
  count: number;
  price: number;
  desc: string;
  reusable?: boolean;
}

export interface BuriedTreasure {
  id: string;
  mapId: MapId;
  x: number;
  y: number;
  rewardKind: 'gold' | 'tank_part' | 'human_equip' | 'tank_unlock';
  rewardId: string;
  amount?: number;
  label: string;
}

export interface BountyRecord {
  id: string;
  name: string;
  alias: string;
  spriteId: string;
  reward: number;
  dangerStars: number;
  locationHint: string;
  desc: string;
  defeated: boolean;
  claimed: boolean;
}

export interface EnemySkill {
  name: string;
  mult: number;
  targetAll?: boolean;
  anim: 'bite' | 'laser' | 'shell' | 'sandstorm' | 'drill_crush';
  chance: number;
}

export interface EnemyTemplate {
  id: string;
  name: string;
  maxHp: number;
  atk: number;
  def: number;
  speed: number;
  exp: number;
  gold: number;
  isMachine: boolean;
  isBounty?: boolean;
  bountyId?: string;
  spriteId: string;
  w: number;
  h: number;
  skills: EnemySkill[];
}

// ==================== Data-Driven Event Script Engine ====================

export type ScriptCommand =
  | { op: 'say'; speaker?: string; portrait?: string; text: string }
  | { op: 'cg'; cgId: string; lines?: string[] }
  | { op: 'choice'; prompt: string; options: { label: string; gotoLabel?: string; steps?: ScriptCommand[] }[] }
  | { op: 'flash'; color?: string; duration?: number }
  | { op: 'sfx'; name: string }
  | { op: 'setFlag'; flag: string; value: boolean | number }
  | { op: 'giveGold'; amount: number }
  | { op: 'giveItem'; itemId: string; count?: number }
  | { op: 'giveGear'; equipId: string }
  | { op: 'giveTankPart'; partId: string }
  | { op: 'recruit'; memberId: CharacterId }
  | { op: 'unlockTank'; tankId: string; mountNow?: boolean }
  | { op: 'healParty' }
  | { op: 'openPanel'; panel: 'hunter_office' | 'garage' | 'chassis_mod' | 'rental_tank' | 'teleport_gate' | 'save_load' }
  | { op: 'teleport'; mapId: MapId; x: number; y: number }
  | { op: 'battle'; enemies: string[]; bg: BattleBgId; onWin?: ScriptCommand[] };

export interface GameState {
  saveVersion: number;
  playTimeSec: number;
  mapId: MapId;
  x: number;
  y: number;
  facing: Direction;
  gold: number;
  stepCount: number;
  /** Whether the active party is currently mounted in their assigned tanks on the overworld */
  fleetMounted: boolean;
  party: PartyMember[];
  tanks: TankState[];
  items: InventoryItem[];
  humanGearBag: HumanEquip[];
  spiritEssence: number;
  bounties: BountyRecord[];
  discoveredTowns: MapId[];
  foundBuriedIds: string[];
  unlockedCgs?: string[];
  flags: Record<string, boolean | number>;
}
