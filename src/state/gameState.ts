// Multi-Tank Fleet, Hole Modification, Special Shells, and 3-Human + 1-Dog State Logic

import {
  DEFAULT_ITEMS,
  HUMAN_EQUIPS,
  INITIAL_BOUNTIES,
  makeTankPart,
} from '../data/catalog.ts';
import type {
  GameState,
  MountHoleType,
  PartyMember,
  SpecialShellId,
  TankPart,
  TankPartSlot,
  TankState,
} from '../types.ts';

function buildTank(
  id: string,
  name: string,
  visualId: string,
  unlocked: boolean,
  chassisWeight: number,
  baseDef: number,
  holes: [MountHoleType, MountHoleType, MountHoleType],
  engineId: string,
  cUnitId: string,
  mainId: string | null,
  subId: string | null,
  seId: string | null,
  isRental = false
): TankState {
  const tank: TankState = {
    id,
    name,
    visualId,
    paintId: 'default',
    unlocked,
    isRental,
    rentalFeeRate: isRental ? 0.1 : 0,
    mapId: 'rust_anchor',
    x: 12,
    y: 6,
    chassisWeight,
    baseDef,
    defUpgradeLv: 0,
    shellCapUpgradeLv: 0,
    maxSpecialShells: 12,
    holes,
    sp: 1000,
    engine: makeTankPart(engineId),
    cUnit: makeTankPart(cUnitId),
    mainGun: mainId ? makeTankPart(mainId) : null,
    subGun: subId ? makeTankPart(subId) : null,
    se: seId ? makeTankPart(seId) : null,
    specialShells: {
      ap_shell: 3,
      cement_shell: 2,
      napalm_shell: 2,
      smoke_shell: 0,
    },
    storage: [],
  };
  tank.sp = getTankMaxSp(tank);
  return tank;
}

export function createInitialState(): GameState {
  // 3 Iconic Mystery Revival Vehicles:
  // 1. 刑警1号·黄金战车 (Recovered outside Dachang No.7 High School)
  // 2. 灵异公交车·4444 (Detected & boarded at misty suburban stop x:8, y:18!)
  // 3. 契约·鬼出租车 (Summoned at Huanggang Village Ghost Station!)
  const tanks: TankState[] = [
    buildTank(
      'azure_wolf',
      '黄金特勤战车',
      'azure_wolf',
      false,
      6.4,
      48,
      ['mainGun', 'subGun', 'se'],
      'eng_hurricane',
      'cu_falcon',
      'gun_105mm',
      'sub_762mg',
      null,
      false
    ),
    buildTank(
      'sand_bison',
      '灵异公交·4444',
      'sand_bison',
      false,
      7.0,
      62,
      ['mainGun', 'subGun', 'sealed'],
      'eng_titan',
      'cu_falcon',
      'gun_140mm',
      'sub_vulcan',
      null,
      false
    ),
    buildTank(
      'red_wasp',
      '契约·鬼出租车',
      'red_wasp',
      false,
      5.4,
      44,
      ['mainGun', 'subGun', 'se'],
      'eng_titan',
      'cu_aegis',
      'gun_120mm_taxi',
      'sub_762mg',
      'se_storm4',
      true
    ),
  ];

  const party: PartyMember[] = [
    {
      id: 'kain',
      name: '杨间',
      classId: 'hunter',
      roleTitle: '鬼眼驭鬼者',
      level: 3,
      exp: 0,
      hp: 185,
      maxHp: 185,
      baseAtk: 36,
      baseDef: 22,
      driveSkill: 40,
      repairSkill: 14,
      speed: 21,
      isDog: false,
      inParty: true,
      assignedTankId: null,
      weapon: HUMAN_EQUIPS.hunter_revolver,
      armor: HUMAN_EQUIPS.duster_coat,
      relic: HUMAN_EQUIPS.ghost_eye_charm,
    },
    {
      id: 'lin',
      name: '冯全',
      classId: 'mechanic',
      roleTitle: '鬼雾老牌刑警',
      level: 5,
      exp: 0,
      hp: 196,
      maxHp: 196,
      baseAtk: 34,
      baseDef: 24,
      driveSkill: 32,
      repairSkill: 52,
      speed: 18,
      isDog: false,
      inParty: false,
      assignedTankId: null,
      weapon: HUMAN_EQUIPS.alloy_wrench,
      armor: HUMAN_EQUIPS.mech_overalls,
      relic: null,
    },
    {
      id: 'rex',
      name: '张韩',
      classId: 'soldier',
      roleTitle: '刺青鬼驭鬼者',
      level: 6,
      exp: 0,
      hp: 216,
      maxHp: 216,
      baseAtk: 46,
      baseDef: 28,
      driveSkill: 30,
      repairSkill: 12,
      speed: 19,
      isDog: false,
      inParty: false,
      assignedTankId: null,
      weapon: HUMAN_EQUIPS.titan_knuckle,
      armor: HUMAN_EQUIPS.soldier_plate,
      relic: null,
    },
    {
      id: 'bolt',
      name: '死机无头鬼影',
      classId: 'dog',
      roleTitle: '三鬼死机平衡',
      level: 7,
      exp: 0,
      hp: 210,
      maxHp: 210,
      baseAtk: 50,
      baseDef: 28,
      driveSkill: 0,
      repairSkill: 0,
      speed: 25,
      isDog: false ? true : true,
      inParty: false,
      assignedTankId: null,
      weapon: HUMAN_EQUIPS.cyber_fang,
      armor: HUMAN_EQUIPS.dog_vest,
      relic: null,
    },
  ];

  return {
    saveVersion: 2,
    playTimeSec: 0,
    mapId: 'rust_anchor',
    x: 12,
    y: 11,
    facing: 'down',
    gold: 750,
    stepCount: 0,
    fleetMounted: false,
    party,
    tanks,
    items: DEFAULT_ITEMS.map((it) => ({ ...it })),
    humanGearBag: [HUMAN_EQUIPS.red_candle_charm],
    spiritEssence: 8,
    bounties: INITIAL_BOUNTIES.map((b) => ({ ...b })),
    discoveredTowns: ['rust_anchor'],
    foundBuriedIds: [],
    flags: {
      introSeen: false,
      linRecruited: false,
      rexRecruited: false,
      boltRecruited: false,
      bunkerGuardDefeated: false,
      tankAcquired: false,
      kronosDefeated: false,
      chestWastelandEast: false,
      chestWastelandWest: false,
      chestBunkerCore: false,
      vendingPrizes: 0,
    },
  };
}

export function getActiveParty(state: GameState): PartyMember[] {
  return state.party.filter((p) => p.inParty);
}

export function getUnlockedTanks(state: GameState): TankState[] {
  return state.tanks.filter((t) => t.unlocked);
}

export function getTankById(state: GameState, tankId: string | null): TankState | undefined {
  if (!tankId) return undefined;
  return state.tanks.find((t) => t.id === tankId && t.unlocked);
}

export function getMemberActiveTank(state: GameState, m: PartyMember): TankState | undefined {
  if (!state.fleetMounted || m.isDog || m.hp <= 0) return undefined;
  const t = getTankById(state, m.assignedTankId);
  if (t && t.sp > 0) return t;
  return undefined;
}

/**
 * Auto-assign newly unlocked tank to the first human party member without a tank!
 */
export function unlockAndAssignTank(state: GameState, tankId: string, mountNow = true): TankState | undefined {
  const tank = state.tanks.find((t) => t.id === tankId);
  if (!tank) return undefined;
  tank.unlocked = true;
  tank.mapId = state.mapId;
  tank.x = state.x;
  tank.y = state.y;
  tank.sp = getTankMaxSp(tank);

  const driver = getActiveParty(state).find((m) => !m.isDog && !m.assignedTankId);
  if (driver) {
    driver.assignedTankId = tank.id;
  } else {
    const anyHuman = state.party.find((m) => !m.isDog && !m.assignedTankId);
    if (anyHuman) anyHuman.assignedTankId = tank.id;
  }

  if (mountNow) {
    state.fleetMounted = true;
  }
  return tank;
}

/**
 * Cycle which unlocked tank a human party member is assigned to drive/ride!
 */
export function cycleMemberTankAssignment(state: GameState, memberId: string): string {
  const m = state.party.find((p) => p.id === memberId);
  if (!m || m.isDog) return '战犬无法驾驶战车。';
  const unlocked = getUnlockedTanks(state);
  if (unlocked.length === 0) return '当前还没有已解锁的战车！';

  const options: (string | null)[] = [...unlocked.map((t) => t.id), null];
  const curIdx = options.indexOf(m.assignedTankId);
  const nextId = options[(curIdx + 1) % options.length];
  m.assignedTankId = nextId;

  // Ensure each tank has at most 1 primary driver if other tanks are free, or allow co-riding!
  if (!nextId) return `${m.name} 设为【徒步随行（不乘车）】。`;
  const tank = getTankById(state, nextId)!;
  return `${m.name} 已分配搭乘【${tank.name}】！`;
}

export function getHumanAtk(m: PartyMember): number {
  const clsBonus = m.classId === 'soldier' ? 6 : 4;
  return m.baseAtk + m.weapon.atk + m.armor.atk + (m.relic?.atk ?? 0) + m.level * clsBonus;
}

export function getHumanDef(m: PartyMember): number {
  const clsBonus = m.classId === 'soldier' ? 5 : 3;
  return m.baseDef + m.weapon.def + m.armor.def + (m.relic?.def ?? 0) + m.level * clsBonus;
}

export function getHumanDrive(m: PartyMember): number {
  return (
    m.driveSkill +
    (m.weapon.driveBonus ?? 0) +
    (m.armor.driveBonus ?? 0) +
    (m.relic?.driveBonus ?? 0)
  );
}

export function getHumanSpeed(m: PartyMember): number {
  return (
    m.speed +
    (m.weapon.speedBonus ?? 0) +
    (m.armor.speedBonus ?? 0) +
    (m.relic?.speedBonus ?? 0)
  );
}

export function equipHumanGearFromBag(
  state: GameState,
  memberId: string,
  bagIndex: number
): { ok: boolean; msg: string } {
  const m = state.party.find((p) => p.id === memberId);
  const gear = state.humanGearBag[bagIndex];
  if (!m || !gear) return { ok: false, msg: '未找到目标角色或装备。' };

  if (gear.allowedClasses && !gear.allowedClasses.includes(m.classId)) {
    return {
      ok: false,
      msg: `【${m.name}】无法装备【${gear.name}】（职业/体型不符）！`,
    };
  }
  if (!gear.allowedClasses && m.isDog && gear.slot !== 'relic') {
    return { ok: false, msg: '死机无头鬼影只能装备鬼影专属奇物或通用灵异遗物！' };
  }

  state.humanGearBag.splice(bagIndex, 1);
  if (gear.slot === 'weapon') {
    state.humanGearBag.push(m.weapon);
    m.weapon = gear;
  } else if (gear.slot === 'armor') {
    state.humanGearBag.push(m.armor);
    m.armor = gear;
  } else {
    if (m.relic) state.humanGearBag.push(m.relic);
    m.relic = gear;
  }
  return { ok: true, msg: `【${m.name}】已装备【${gear.name}】！` };
}

export function unequipHumanRelic(state: GameState, memberId: string): { ok: boolean; msg: string } {
  const m = state.party.find((p) => p.id === memberId);
  if (!m || !m.relic) return { ok: false, msg: '当前未佩戴可卸下的灵异遗物。' };
  const prev = m.relic;
  m.relic = null;
  state.humanGearBag.push(prev);
  return { ok: true, msg: `已卸下【${prev.name}】并收回随身武具箱。` };
}

export function getTankDryWeight(tank: TankState): number {
  const openHolesWeight = tank.holes.filter((h) => h !== 'sealed').length * 0.25;
  let w = tank.chassisWeight + openHolesWeight + tank.defUpgradeLv * 0.35 + tank.engine.weight + tank.cUnit.weight;
  if (tank.mainGun) w += tank.mainGun.weight;
  if (tank.subGun) w += tank.subGun.weight;
  if (tank.se) w += tank.se.weight;
  return Math.round(w * 100) / 100;
}

export function getTankMaxLoad(tank: TankState): number {
  return tank.engine.maxLoad ?? 24.5;
}

export function getTankMaxSp(tank: TankState): number {
  const spareTons = getTankMaxLoad(tank) - getTankDryWeight(tank);
  return Math.max(0, Math.round(spareTons * 100));
}

export function getTankCurrentWeight(tank: TankState): number {
  return Math.round((getTankDryWeight(tank) + tank.sp / 100) * 100) / 100;
}

export function getTankDefense(tank: TankState): number {
  return tank.baseDef + tank.defUpgradeLv * 12 + tank.cUnit.def;
}

export function getSpecialShellTotal(tank: TankState): number {
  return Object.values(tank.specialShells).reduce((a, b) => a + b, 0);
}

/**
 * Chassis Hole Modification (开穴改造):
 * Hole 0: mainGun <-> sealed
 * Hole 1: subGun <-> se <-> sealed
 * Hole 2: se <-> subGun <-> sealed
 */
export function modifyTankHole(tank: TankState, holeIndex: 0 | 1 | 2, newType: MountHoleType): { ok: boolean; msg: string } {
  if (tank.isRental) {
    return { ok: false, msg: '出租战车受车行合约限制，不可进行底盘开穴改造！' };
  }
  const prev = tank.holes[holeIndex];
  if (prev === newType) return { ok: false, msg: '该穴位已经是此类型了。' };

  tank.holes[holeIndex] = newType;
  // Auto-unequip weapon if its required hole type is no longer present on the chassis
  if (!tank.holes.includes('mainGun') && tank.mainGun) {
    tank.storage.push(tank.mainGun);
    tank.mainGun = null;
  }
  if (!tank.holes.includes('subGun') && tank.subGun) {
    tank.storage.push(tank.subGun);
    tank.subGun = null;
  }
  if (!tank.holes.includes('se') && tank.se) {
    tank.storage.push(tank.se);
    tank.se = null;
  }
  const maxSp = getTankMaxSp(tank);
  if (tank.sp > maxSp) tank.sp = maxSp;
  return { ok: true, msg: `【${tank.name}】第 ${holeIndex + 1} 穴位已改造为【${describeHole(newType)}】（最大SP:${maxSp}）！` };
}

export function describeHole(h: MountHoleType): string {
  switch (h) {
    case 'mainGun': return '主炮穴';
    case 'subGun': return '副炮穴';
    case 'se': return 'S-E特殊炮穴';
    case 'sealed': return '封闭减重穴';
  }
}

export function equipTankPart(tank: TankState, partUid: string): { ok: boolean; msg: string } {
  if (tank.isRental) {
    return { ok: false, msg: '出租战车为固定制式配置，无法拆装内部配件！' };
  }
  const idx = tank.storage.findIndex((p) => p.uid === partUid);
  if (idx < 0) return { ok: false, msg: '未找到该战车配件。' };
  const incoming = tank.storage[idx];
  const slot: TankPartSlot = incoming.slot;

  if ((slot === 'mainGun' || slot === 'subGun' || slot === 'se') && !tank.holes.includes(slot)) {
    return {
      ok: false,
      msg: `底盘未开启【${describeSlot(slot)}穴】！请先前往黄岗村灵异改装站开穴！`,
    };
  }

  const current = tank[slot];
  const nextEngine = slot === 'engine' ? incoming : tank.engine;
  const nextMaxLoad = nextEngine.maxLoad ?? 24.5;
  const openHolesWeight = tank.holes.filter((h) => h !== 'sealed').length * 0.25;
  let nextDry = tank.chassisWeight + openHolesWeight + tank.defUpgradeLv * 0.35 + nextEngine.weight;
  nextDry += (slot === 'cUnit' ? incoming : tank.cUnit).weight;
  const mg = slot === 'mainGun' ? incoming : tank.mainGun;
  const sg = slot === 'subGun' ? incoming : tank.subGun;
  const se = slot === 'se' ? incoming : tank.se;
  if (mg) nextDry += mg.weight;
  if (sg) nextDry += sg.weight;
  if (se) nextDry += se.weight;

  if (nextDry > nextMaxLoad - 0.5) {
    return {
      ok: false,
      msg: `载重超限！装上后自重 ${nextDry.toFixed(2)}t 超过引擎上限 ${nextMaxLoad.toFixed(2)}t，请先升级引擎！`,
    };
  }

  tank.storage.splice(idx, 1);
  if (current) tank.storage.push(current);

  if (slot === 'engine') tank.engine = incoming;
  else if (slot === 'cUnit') tank.cUnit = incoming;
  else if (slot === 'mainGun') tank.mainGun = incoming;
  else if (slot === 'subGun') tank.subGun = incoming;
  else if (slot === 'se') tank.se = incoming;

  const maxSp = getTankMaxSp(tank);
  if (tank.sp > maxSp) tank.sp = maxSp;
  return { ok: true, msg: `已为【${tank.name}】装备【${incoming.name}】！装甲上限 ${maxSp} SP。` };
}

export function unequipTankSlot(
  tank: TankState,
  slot: 'mainGun' | 'subGun' | 'se'
): { ok: boolean; msg: string } {
  if (tank.isRental) return { ok: false, msg: '出租战车无法拆卸制式武器。' };
  const cur = tank[slot];
  if (!cur) return { ok: false, msg: '该穴位当前为空。' };
  tank[slot] = null;
  tank.storage.push(cur);
  const maxSp = getTankMaxSp(tank);
  return { ok: true, msg: `已卸下【${cur.name}】，装甲片上限提升至 ${maxSp} SP！` };
}

export function toggleMount(state: GameState, mapAllowsTank: boolean): { ok: boolean; msg: string } {
  const unlocked = getUnlockedTanks(state);
  if (unlocked.length === 0) {
    return { ok: false, msg: '当前尚未接管载具！请先前往东南【大昌七中】回收黄金战车、按M键雷达探测或去黄岗村契约鬼出租车。' };
  }
  if (state.fleetMounted) {
    state.fleetMounted = false;
    for (const t of unlocked) {
      t.mapId = state.mapId;
      t.x = state.x;
      t.y = state.y;
    }
    return { ok: true, msg: '全队下车，切换为徒步探索模式。' };
  }
  if (!mapAllowsTank) {
    return { ok: false, msg: '狭窄地下掩体与室内区域无法驾驶战车通行！' };
  }
  // Auto-assign any unassigned human to an unlocked tank so nobody is left behind unintentionally
  for (const m of getActiveParty(state)) {
    if (!m.isDog && !m.assignedTankId) {
      const freeTank = unlocked.find((t) => !state.party.some((p) => p.assignedTankId === t.id)) ?? unlocked[0];
      m.assignedTankId = freeTank.id;
    }
  }
  const nearAny = unlocked.some(
    (t) => t.mapId === state.mapId && Math.abs(t.x - state.x) <= 2 && Math.abs(t.y - state.y) <= 2
  );
  for (const t of unlocked) {
    t.mapId = state.mapId;
    t.x = state.x;
    t.y = state.y;
  }
  state.fleetMounted = true;
  if (!nearAny) {
    return {
      ok: true,
      msg: `👁 鬼域红光闪过，远程折跃召回【${unlocked.map((t) => t.name).join(' · ')}】登车出发！`,
    };
  }
  return { ok: true, msg: `全战车编队【${unlocked.map((t) => t.name).join(' · ')}】启动出发！` };
}

export function addItem(state: GameState, itemId: string, amount = 1): void {
  const hit = state.items.find((i) => i.id === itemId);
  if (hit) hit.count += amount;
}

export function buySpecialShell(tank: TankState, shellId: SpecialShellId, price: number, state: GameState): { ok: boolean; msg: string } {
  const total = getSpecialShellTotal(tank);
  if (total >= tank.maxSpecialShells) {
    return { ok: false, msg: `【${tank.name}】特殊炮弹仓已满 (${total}/${tank.maxSpecialShells})！可去改造屋扩容。` };
  }
  if (state.gold < price) {
    return { ok: false, msg: `金币不足！需要 ${price} G。` };
  }
  state.gold -= price;
  tank.specialShells[shellId] = (tank.specialShells[shellId] ?? 0) + 1;
  return { ok: true, msg: `已装填 1 发特殊弹药！（弹仓 ${total + 1}/${tank.maxSpecialShells}）` };
}

export function grantBattleExp(state: GameState, exp: number): string[] {
  const logs: string[] = [];
  for (const m of state.party) {
    if (!m.inParty || m.hp <= 0) continue;
    m.exp += exp;
    const needed = m.level * 65;
    if (m.exp >= needed) {
      m.exp -= needed;
      m.level += 1;
      const hpGain = m.classId === 'soldier' ? 28 : m.isDog ? 22 : 20;
      m.maxHp += hpGain;
      m.hp = m.maxHp;
      m.baseAtk += m.classId === 'soldier' ? 6 : 4;
      m.baseDef += m.classId === 'soldier' ? 5 : 3;
      m.driveSkill += m.classId === 'hunter' ? 6 : 3;
      m.repairSkill += m.classId === 'mechanic' ? 7 : 2;
      logs.push(`★ ${m.name}(${m.roleTitle}) 升至 Lv.${m.level}！HP+${hpGain}！`);
    }
  }
  return logs;
}

export function describeSlot(slot: TankPartSlot): string {
  switch (slot) {
    case 'engine': return '引擎';
    case 'cUnit': return 'C装置';
    case 'mainGun': return '主炮';
    case 'subGun': return '副炮';
    case 'se': return 'S-E特殊炮';
  }
}
