// Multi-Tank Fleet (Up to 3 Independent Tanks + 1 Cyber-Dog) Side-View Battle Engine
// Includes Special Shells (AP, Cement, Napalm, Smoke) & Hunter/Mechanic/Soldier Class Skills!

import { sound } from '../audio/synth.ts';
import { TANK_VISUAL_MANIFEST } from '../data/assetManifest.ts';
import { ENEMIES, SPECIAL_SHELL_CATALOG } from '../data/catalog.ts';
import {
  drawBattlePartyMember,
  drawCutInBanner,
  drawEnemySprite,
  drawTankSideView,
  getAssetImage,
} from '../gfx/sprites.ts';
import {
  getActiveParty,
  getHumanAtk,
  getHumanDef,
  getHumanDrive,
  getHumanSpeed,
  getMemberActiveTank,
  getTankDefense,
  getTankMaxSp,
  grantBattleExp,
  toggleMount,
} from '../state/gameState.ts';
import type {
  AnimStyle,
  BattleBgId,
  CharacterId,
  GameState,
  PartyMember,
  SpecialShellId,
  TankPart,
  TankState,
} from '../types.ts';
import { SCREEN_W, drawGauge, drawWindow, fitTextPx, wrapLinesPx } from '../ui/uiDraw.ts';

interface LiveEnemy {
  uid: number;
  templateId: string;
  name: string;
  hp: number;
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
  renderScale: number;
  x: number;
  y: number;
  hurtTimer: number;
  lungeX: number;
  cemented: boolean;
  burningTurns: number;
  smokedTurns: number;
  revivedOnce?: boolean;
}

interface QueuedAction {
  actorKind: 'human' | 'dog' | 'enemy';
  actorId: string;
  speed: number;
  label: string;
  anim: AnimStyle | 'enemy_bite' | 'enemy_laser' | 'enemy_shell' | 'enemy_sandstorm' | 'enemy_drill';
  targetIdx: number;
  targetAll?: boolean;
  power: number;
  tankRef?: TankState;
  tankWeapon?: TankPart;
  specialShellId?: SpecialShellId;
  itemId?: string;
  hpCost?: number;
  inflictStatus?: 'cemented' | 'smoked';
  selfHeal?: number;
  ignoreDefRatio?: number;
  cutIn?: { who: CharacterId; title: string };
}

interface Projectile {
  kind: 'shell' | 'heavy_shell' | 'bullet' | 'missile' | 'grenade' | 'laser' | 'cement' | 'coffin_spike';
  x: number;
  y: number;
  sx: number;
  sy: number;
  tx: number;
  ty: number;
  arcH: number;
  t: number;
  dur: number;
  color: string;
}

interface SlashVfx {
  kind: 'claw' | 'coffin_cross' | 'gold_cube' | 'knock_echo' | 'ghost_hands';
  x: number;
  y: number;
  life: number;
  maxLife: number;
}

interface Particle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  size: number;
  life: number;
  maxLife: number;
  color: string;
  gravity?: number;
  glow?: boolean;
}

interface ShockRing {
  x: number;
  y: number;
  r: number;
  maxR: number;
  life: number;
  maxLife: number;
  color: string;
}

interface PopNumber {
  x: number;
  y: number;
  vy: number;
  text: string;
  color: string;
  life: number;
}

interface MenuCommand {
  label: string;
  desc: string;
  needsTarget: boolean;
  build?: (targetIdx: number) => QueuedAction | null;
  subMenu?: 'item' | 'shells' | 'mount' | 'flee';
}

export interface BattleResult {
  outcome: 'victory' | 'fled' | 'defeat';
  bountyDefeatedId?: string;
}

// Staggered 3-Tank Echelon Formation Coordinates on 960x380 Battlefield!
// Zero-Overlap 3-Lane Highway Formation (Scaled down cleanly with 2.5D depth!)
const TANK_FORMATION_SLOTS = [
  { x: 586, y: 220, scale: 0.62 }, // Slot 0: Center-Left Main Vanguard
  { x: 780, y: 182, scale: 0.56 }, // Slot 1: Back-Right Far Highway Lane
  { x: 774, y: 274, scale: 0.62 }, // Slot 2: Front-Right Near Foreground Lane
];

export class BattleScene {
  private state: GameState;
  private enemies: LiveEnemy[] = [];
  private isBossBattle = false;
  private bgStyle: BattleBgId;
  private onFinish: (res: BattleResult) => void;

  private phase:
    | 'intro'
    | 'select_cmd'
    | 'select_shell'
    | 'select_item'
    | 'select_target'
    | 'executing'
    | 'victory'
    | 'defeat' = 'intro';

  private animTime = 0;
  private phaseTimer = 0;
  private screenShake = 0;
  private hitStopTimer = 0;
  private battleSpeed: 1 | 2 = 1;
  private camZoom = 1.0;
  private camFocusX = 480;
  private camFocusY = 215;
  private fogRibbons: { x: number; y: number; w: number; h: number; spd: number; alpha: number }[] = [];
  private tankRecoils = new Map<string, number>();
  private seOpenTanks = new Set<string>();
  private crimsonDomainTimer = 0; // Yang Jian's 5-Layer Crimson Ghost Domain visual field!
  private cutInState: { who: CharacterId; title: string; timer: number } | null = null;

  private controllableQueue: PartyMember[] = [];
  private currentMemberIdx = 0;
  private commands: MenuCommand[] = [];
  private cmdCursor = 0;
  private shellCursor = 0;
  private pendingShellId: SpecialShellId | null = null;
  private itemCursor = 0;
  private targetCursor = 0;
  private pendingActions: QueuedAction[] = [];
  private activeAction: QueuedAction | null = null;
  private actionSubPhase: 'windup' | 'travel' | 'impact' = 'windup';
  private actionTimer = 0;

  private actorPoses = new Map<CharacterId, 'idle' | 'attack' | 'hurt' | 'dead'>();
  private actorDashX = new Map<CharacterId, number>();
  private undyingTriggered = new Set<CharacterId>();

  private projectiles: Projectile[] = [];
  private particles: Particle[] = [];
  private rings: ShockRing[] = [];
  private slashes: SlashVfx[] = [];
  private popups: PopNumber[] = [];
  private ambientDust: { x: number; y: number; spd: number; sz: number }[] = [];
  private logs: string[] = [];
  private victoryRewardsShown = false;

  constructor(
    state: GameState,
    enemyIds: string[],
    bgStyle: BattleBgId,
    onFinish: (res: BattleResult) => void
  ) {
    this.state = state;
    this.bgStyle = bgStyle;
    this.onFinish = onFinish;

    for (let i = 0; i < 24; i++) {
      this.ambientDust.push({
        x: Math.random() * SCREEN_W,
        y: 60 + Math.random() * 290,
        spd: 14 + Math.random() * 26,
        sz: 2 + Math.floor(Math.random() * 2),
      });
    }
    for (let i = 0; i < 9; i++) {
      this.fogRibbons.push({
        x: Math.random() * SCREEN_W,
        y: 238 + (i % 3) * 38 + Math.random() * 14,
        w: 140 + Math.random() * 140,
        h: 14 + Math.random() * 12,
        spd: 12 + Math.random() * 18,
        alpha: 0.08 + Math.random() * 0.08,
      });
    }

    // Non-overlapping 3-lane enemy triangle on left half (with 2.5D depth scaling)
    const slots = [
      { x: 242, y: 218, scale: 0.85 }, // Slot 0: Center-Right Vanguard
      { x: 58, y: 182, scale: 0.78 },  // Slot 1: Back-Upper-Left
      { x: 114, y: 252, scale: 0.88 }, // Slot 2: Front-Lower-Left
    ];

    enemyIds.forEach((id, i) => {
      const tpl = ENEMIES[id];
      if (tpl.isBounty) this.isBossBattle = true;
      const slotCfg =
        id === 'kronos_boss'
          ? { x: 92, y: 158, scale: 0.90 }
          : tpl.isBounty || id === 'bunker_guardian'
            ? { x: 182, y: 192, scale: 0.92 }
            : slots[i % slots.length];
      this.enemies.push({
        uid: i + 1,
        templateId: id,
        name: tpl.name,
        hp: tpl.maxHp,
        maxHp: tpl.maxHp,
        atk: tpl.atk,
        def: tpl.def,
        speed: tpl.speed,
        exp: tpl.exp,
        gold: tpl.gold,
        isMachine: tpl.isMachine,
        isBounty: tpl.isBounty,
        bountyId: tpl.bountyId,
        spriteId: tpl.spriteId,
        w: Math.round(tpl.w * slotCfg.scale),
        h: Math.round(tpl.h * slotCfg.scale),
        renderScale: slotCfg.scale,
        x: slotCfg.x,
        y: slotCfg.y,
        hurtTimer: 0,
        lungeX: 0,
        cemented: false,
        burningTurns: 0,
        smokedTurns: 0,
      });
    });

    for (const p of this.state.party) {
      this.actorPoses.set(p.id, p.hp > 0 ? 'idle' : 'dead');
      this.actorDashX.set(p.id, 0);
    }

    if (this.isBossBattle) {
      sound.sfx('alert');
      sound.playBgm('boss');
      this.pushLog(`【S级灭城档案】${this.enemies[0].name} 从青黑阴霾中现身！`);
    } else {
      sound.playBgm('battle');
      this.pushLog(`${this.enemies.map((e) => e.name).join('、')} 从灵异迷雾中逼近！`);
    }
    this.phaseTimer = 0.65;
  }

  private pushLog(msg: string): void {
    this.logs.push(msg);
    if (this.logs.length > 4) this.logs.shift();
  }

  private getFieldedTanks(): TankState[] {
    if (!this.state.fleetMounted || this.bgStyle !== 'desert') return [];
    const seen = new Set<string>();
    const out: TankState[] = [];
    for (const m of getActiveParty(this.state)) {
      const t = getMemberActiveTank(this.state, m);
      if (t && !seen.has(t.id)) {
        seen.add(t.id);
        out.push(t);
      }
    }
    return out;
  }

  private tankScreenPos(tank: TankState): { x: number; y: number; scale: number } {
    const list = this.getFieldedTanks();
    if (list.length === 1) return { x: 668, y: 232, scale: 0.64 };
    if (list.length === 2) {
      const i2 = Math.max(0, list.findIndex((t) => t.id === tank.id));
      return i2 === 0 ? { x: 594, y: 216, scale: 0.61 } : { x: 774, y: 264, scale: 0.61 };
    }
    const idx = Math.max(0, list.findIndex((t) => t.id === tank.id));
    return TANK_FORMATION_SLOTS[idx % TANK_FORMATION_SLOTS.length];
  }

  private startTurnInput(): void {
    this.pendingActions = [];
    this.pendingShellId = null;
    this.controllableQueue = getActiveParty(this.state).filter((m) => !m.isDog && m.hp > 0);
    if (this.controllableQueue.length === 0) {
      this.phase = 'defeat';
      this.pushLog('全员失去了战斗能力……');
      return;
    }
    this.currentMemberIdx = 0;
    this.setupCommandsForCurrent();
    this.phase = 'select_cmd';
  }

  private currentMember(): PartyMember {
    return this.controllableQueue[this.currentMemberIdx];
  }

  private setupCommandsForCurrent(): void {
    const m = this.currentMember();
    const cmds: MenuCommand[] = [];
    const tank = this.bgStyle !== 'desert' ? undefined : getMemberActiveTank(this.state, m);
    const driveBonus = Math.round(getHumanDrive(m) * 0.6);
    const effSpeed = getHumanSpeed(m);

    if (tank) {
      if (tank.mainGun) {
        const mg = tank.mainGun;
        cmds.push({
          label: `主炮射击 (${mg.ammo}/${mg.maxAmmo})`,
          desc: `【${tank.name} · ${mg.name}】威力 ${mg.atk} · 重型穿甲轰击`,
          needsTarget: !mg.targetAll,
          build: (tIdx) => {
            if (mg.ammo <= 0) return null;
            return {
              actorKind: 'human',
              actorId: m.id,
              speed: effSpeed + 2,
              label: `${m.name}驾驶【${tank.name}】以${mg.name}开火！`,
              anim: mg.anim,
              targetIdx: tIdx,
              targetAll: mg.targetAll,
              power: mg.atk + driveBonus + Math.round(tank.cUnit.hitBonus * 0.7),
              tankRef: tank,
              tankWeapon: mg,
            };
          },
        });

        cmds.push({
          label: '特殊炮弹仓',
          desc: '发射弹仓内的【棺材钉破邪弹 / 液态纯金封魔弹 / 红鬼烛燃魂弹 / 白色鬼烛弹】！',
          needsTarget: false,
          subMenu: 'shells',
        });
      }

      if (tank.subGun) {
        const sg = tank.subGun;
        cmds.push({
          label: `副炮扫射 (∞)`,
          desc: `【${sg.name}】威力 ${sg.atk} · 无限弹药${sg.targetAll ? '全体压制' : '速射'}`,
          needsTarget: !sg.targetAll,
          build: (tIdx) => ({
            actorKind: 'human',
            actorId: m.id,
            speed: m.speed + 4,
            label: `${m.name}操纵【${tank.name}】副炮倾泻弹雨！`,
            anim: 'mg_vulcan',
            targetIdx: tIdx,
            targetAll: sg.targetAll,
            power: sg.atk + Math.round(driveBonus * 0.5),
            tankRef: tank,
            tankWeapon: sg,
          }),
        });
      }

      if (tank.se) {
        const se = tank.se;
        cmds.push({
          label: `S-E 齐射 (${se.ammo}/${se.maxAmmo})`,
          desc: `【${se.name}】威力 ${se.atk} · 车顶导弹巢全体制导轰炸`,
          needsTarget: false,
          build: (tIdx) => {
            if (se.ammo <= 0) return null;
            return {
              actorKind: 'human',
              actorId: m.id,
              speed: m.speed + 1,
              label: `${m.name}启动【${tank.name} · ${se.name}】全弹升空！`,
              anim: 'se_missiles',
              targetIdx: tIdx,
              targetAll: true,
              power: se.atk + driveBonus,
              tankRef: tank,
              tankWeapon: se,
            };
          },
        });
      }

      // Class-specific Mystery Revival Vehicle Skills (Yang Jian's 五秒计划 unlocks after Act IV deadlocked revival!)
      if (m.classId === 'hunter') {
        const hasLayer5 = Boolean(this.state.flags.boltRecruited);
        cmds.push({
          label: hasLayer5 ? '绝技 · 五秒计划' : '绝技 · 鬼域红光齐射',
          desc: hasLayer5
            ? '杨间开启五层猩红鬼域校准弹道！主武装+副武装+灵异阵列同步轰击源头！'
            : '杨间以鬼域红光锁定厉鬼轨迹！主武装+副武装+灵异阵列协同压制！',
          needsTarget: true,
          build: (tIdx) => {
            const mg = tank.mainGun;
            if (!mg || mg.ammo <= 0) return null;
            const bonus = (tank.subGun?.atk ?? 0) * 0.55 + (tank.se && tank.se.ammo > 0 ? tank.se.atk * 0.65 : 0);
            return {
              actorKind: 'human',
              actorId: m.id,
              speed: m.speed + 6,
              label: hasLayer5
                ? `${m.name}额头鬼眼骤然睁开——【五秒计划 · 五层鬼域全弹贯穿】！！`
                : `${m.name}以鬼眼红光锁死目标——【鬼域协同 · 全武装压制】！！`,
              anim: 'all_out_salvo',
              targetIdx: tIdx,
              targetAll: Boolean(tank.se && tank.se.ammo > 0),
              power: Math.round(mg.atk * (hasLayer5 ? 1.35 : 1.22) + bonus + driveBonus),
              tankRef: tank,
              tankWeapon: mg,
              cutIn: {
                who: m.id,
                title: hasLayer5 ? '五秒计划 · 五层鬼域一击钉死！！' : '鬼眼锁定 · 全员协同压制！！',
              },
            };
          },
        });
      } else if (m.classId === 'mechanic') {
        cmds.push({
          label: '特技 · 坟土焊金',
          desc: '冯全以坟土封堵裂口并焊合应急黄金板，当场修复受损载具约 200 点黄金隔绝度(SP)',
          needsTarget: false,
          build: () => ({
            actorKind: 'human',
            actorId: m.id,
            speed: m.speed + 5,
            label: `${m.name}催动鬼雾封堵破口——【战地坟土 · 黄金隔绝层抢修】！`,
            anim: 'repair_beam',
            targetIdx: 0,
            power: 150 + m.repairSkill,
            tankRef: tank,
            cutIn: { who: m.id, title: '鬼雾封门 · 黄金隔绝层焊死！！' },
          }),
        });
      } else if (m.classId === 'soldier') {
        cmds.push({
          label: '特技 · 鬼影附炮',
          desc: '张韩将背后恶鬼刺青缠绕炮管轰击，打出 1.55 倍无视规律凶戾重炮！',
          needsTarget: true,
          build: (tIdx) => {
            const mg = tank.mainGun;
            if (!mg || mg.ammo <= 0) return null;
            return {
              actorKind: 'human',
              actorId: m.id,
              speed: effSpeed + 2,
              label: `${m.name}催动背后恶鬼黑影附着主炮——【刺青恶鬼 · 破甲重轰】！`,
              anim: 'cannon_heavy',
              targetIdx: tIdx,
              power: Math.round(mg.atk * 1.55 + driveBonus),
              tankRef: tank,
              tankWeapon: mg,
              cutIn: { who: m.id, title: '恶鬼刺青出窍 · 给我轰碎它！！' },
            };
          },
        });
      }
    } else {
      cmds.push({
        label: `武器攻击 (${m.weapon.name})`,
        desc: `使用【${m.weapon.name}】发动攻击`,
        needsTarget: true,
        build: (tIdx) => ({
          actorKind: 'human',
          actorId: m.id,
          speed: m.speed,
          label: `${m.name}使用【${m.weapon.name}】出击！`,
          anim: m.weapon.anim,
          targetIdx: tIdx,
          power: getHumanAtk(m),
        }),
      });

      if (m.classId === 'hunter') {
        const headlessDone = Boolean(this.state.bounties.find((b) => b.id === 'bounty_headless')?.defeated);
        const hasDeadlocked = Boolean(this.state.flags.boltRecruited);
        const domainLv = hasDeadlocked
          ? 5
          : this.state.flags.rexRecruited
            ? 3
            : headlessDone || this.state.flags.linRecruited
              ? 2
              : 1;
        const domainCfg =
          domainLv === 5
            ? { name: '五层鬼域', hp: 14, mult: 1.82, pen: 0.45, cut: '三鬼死机 · 五层鬼域张开！！' }
            : domainLv === 3
              ? { name: '三层鬼域', hp: 13, mult: 1.65, pen: 0.35, cut: '鬼眼扩张 · 三层鬼域覆盖！！' }
              : domainLv === 2
                ? { name: '二层鬼域', hp: 12, mult: 1.55, pen: 0.3, cut: '鬼眼红光 · 二层鬼域折射！！' }
                : { name: '一层鬼域', hp: 10, mult: 1.42, pen: 0.2, cut: '初开鬼眼 · 一层红光笼罩！！' };

        cmds.push({
          label: `鬼眼 · ${domainCfg.name} (反噬${domainCfg.hp}HP)`,
          desc: `展开【${domainCfg.name}】猩红鬼光贯穿目标，造成 ${domainCfg.mult} 倍伤害（无视 ${Math.round(domainCfg.pen * 100)}% 灵异防御，反噬 ${domainCfg.hp} HP）`,
          needsTarget: true,
          build: (tIdx) => ({
            actorKind: 'human',
            actorId: m.id,
            speed: effSpeed + 4,
            label: `杨间额头鬼眼红光亮起——【${domainCfg.name} · 猩红冲击】！！`,
            anim: 'rifle_burst',
            targetIdx: tIdx,
            power: Math.round(getHumanAtk(m) * domainCfg.mult),
            hpCost: domainCfg.hp,
            ignoreDefRatio: domainCfg.pen,
            cutIn: { who: m.id, title: domainCfg.cut },
          }),
        });

        if (headlessDone || hasDeadlocked) {
          const shCost = hasDeadlocked ? 10 : 12;
          const shMult = hasDeadlocked ? 1.38 : 1.28;
          cmds.push({
            label: hasDeadlocked ? `鬼影 · 死机压制 (反噬${shCost}HP)` : `无头鬼影 · 暗影压制 (反噬${shCost}HP)`,
            desc: `驱使无头鬼影压制目标 ${shMult} 倍伤害，施加【灵异压制】降防 45% 且打断 Boss 濒死复苏！`,
            needsTarget: true,
            build: (tIdx) => ({
              actorKind: 'human',
              actorId: m.id,
              speed: effSpeed + 5,
              label: hasDeadlocked
                ? '杨间脚下黑影骤然暴起——【死机无头鬼影 · 停转压制】！！'
                : '杨间催动刚驾驭的无头鬼影——【暗影攫取 · 灵异压制】！！',
              anim: 'pistol_triple',
              targetIdx: tIdx,
              power: Math.round(getHumanAtk(m) * shMult),
              hpCost: shCost,
              inflictStatus: 'cemented',
              cutIn: { who: m.id, title: hasDeadlocked ? '鬼影死机 · 给我压制停转！！' : '无头鬼影 · 给我按住它！！' },
            }),
          });
        } else {
          cmds.push({
            label: '鬼眼 · 红光挪移 (反噬8HP)',
            desc: '一层鬼域红光冲击敌方全体（0.72倍伤害 + 2回合45%错位），并借红光挪移回复 25 HP（先扣8HP反噬，满血时不溢出）',
            needsTarget: false,
            build: (tIdx) => ({
              actorKind: 'human',
              actorId: m.id,
              speed: effSpeed + 6,
              label: '杨间催动一层鬼域红光闪身挪移——【红光错位 · 规避规律】！',
              anim: 'pistol_triple',
              targetIdx: tIdx,
              targetAll: true,
              power: Math.round(getHumanAtk(m) * 0.72),
              hpCost: 8,
              selfHeal: 25,
              inflictStatus: 'smoked',
            }),
          });
        }
      } else if (m.classId === 'mechanic') {
        cmds.push({
          label: '鬼雾 · 浓雾蔽天 (反噬12HP)',
          desc: '张开浓稠鬼雾侵蚀敌方全体 1.22 倍伤害，施加 2 回合【浓雾遮蔽】(敌方袭击 45% 落空)！',
          needsTarget: false,
          build: (tIdx) => ({
            actorKind: 'human',
            actorId: m.id,
            speed: effSpeed + 4,
            label: '冯全周身青白鬼雾骤然弥漫——【鬼雾蔽天 · 杀人规律偏转】！！',
            anim: 'wrench_smash',
            targetIdx: tIdx,
            targetAll: true,
            power: Math.round(getHumanAtk(m) * 1.22),
            hpCost: 12,
            inflictStatus: 'smoked',
            cutIn: { who: m.id, title: '鬼雾遮眼 · 迷失规律！！' },
          }),
        });
        cmds.push({
          label: '坟土 · 死人土活埋 (反噬15HP)',
          desc: '掀起鬼棺死人坟土掩埋单体目标 1.75 倍伤害，并施加【压制】降防 45% 与打断再生！',
          needsTarget: true,
          build: (tIdx) => ({
            actorKind: 'human',
            actorId: m.id,
            speed: effSpeed + 3,
            label: '冯全掀翻脚下死人坟土——【鬼棺坟土 · 活埋压制】！！',
            anim: 'wrench_smash',
            targetIdx: tIdx,
            power: Math.round(getHumanAtk(m) * 1.75),
            hpCost: 15,
            inflictStatus: 'cemented',
            cutIn: { who: m.id, title: '死人坟土 · 给我活埋封死！！' },
          }),
        });
      } else if (m.classId === 'soldier') {
        cmds.push({
          label: '刺青 · 恶鬼扑杀 (反噬18HP)',
          desc: '释放背后狰狞恶鬼刺青离体撕咬，造成 1.95 倍凶戾爆发（无视 70% 灵异防御，消耗 18 HP）！',
          needsTarget: true,
          build: (tIdx) => ({
            actorKind: 'human',
            actorId: m.id,
            speed: effSpeed + 4,
            label: '张韩右肩刺青骤然化作摩天黑影——【恶鬼离体 · 凶爪绞杀】！！',
            anim: 'soldier_combo',
            targetIdx: tIdx,
            power: Math.round(getHumanAtk(m) * 1.95),
            hpCost: 18,
            ignoreDefRatio: 0.7,
            cutIn: { who: m.id, title: '背上这只恶鬼——给我撕碎它！！' },
          }),
        });
        cmds.push({
          label: '恶鬼护体 · 血契反噬',
          desc: '以背后恶鬼替伤稳住肉身：立即恢复自身 55 HP 并挥爪反击目标（1.15 倍伤害）！',
          needsTarget: true,
          build: (tIdx) => ({
            actorKind: 'human',
            actorId: m.id,
            speed: effSpeed + 2,
            label: '张韩背后恶鬼发出低吼护主——【恶鬼护体 · 血契反击】！',
            anim: 'soldier_combo',
            targetIdx: tIdx,
            power: Math.round(getHumanAtk(m) * 1.15),
            selfHeal: 55,
          }),
        });
      }
    }

    cmds.push({ label: '灵异道具', desc: '使用红白鬼烛、液态黄金封魔囊、鬼血镇静剂或应急补给', needsTarget: false, subMenu: 'item' });
    if (this.state.tanks.some((t) => t.unlocked) && this.bgStyle === 'desert') {
      cmds.push({
        label: this.state.fleetMounted ? '乘降 · 全员下车' : '乘降 · 全员登车',
        desc: '在战斗中即时切换【灵异载具掩护】与【驭鬼者徒步交锋】',
        needsTarget: false,
        subMenu: 'mount',
      });
    }
    if (!this.isBossBattle) {
      cmds.push({ label: '脱离战斗', desc: '掩护全队撤离当前遭遇战', needsTarget: false, subMenu: 'flee' });
    }

    this.commands = cmds;
    this.cmdCursor = 0;
  }

  private availableShellsForCurrent(): { id: SpecialShellId; name: string; count: number; desc: string }[] {
    const tank = getMemberActiveTank(this.state, this.currentMember());
    if (!tank) return [];
    const out: { id: SpecialShellId; name: string; count: number; desc: string }[] = [];
    for (const id of Object.keys(SPECIAL_SHELL_CATALOG) as SpecialShellId[]) {
      const reserved = this.pendingActions.filter(
        (a) => a.tankRef?.id === tank.id && a.specialShellId === id
      ).length;
      const cnt = (tank.specialShells[id] ?? 0) - reserved;
      if (cnt > 0) {
        const meta = SPECIAL_SHELL_CATALOG[id];
        out.push({ id, name: meta.name, count: cnt, desc: meta.desc });
      }
    }
    return out;
  }

  public handleKey(code: string): void {
    if (code === 'ShiftLeft' || code === 'ShiftRight') {
      this.battleSpeed = this.battleSpeed === 1 ? 2 : 1;
      sound.sfx('cursor');
      return;
    }
    if (this.phase === 'select_cmd') {
      if (code === 'ArrowUp' || code === 'KeyW') {
        this.cmdCursor = (this.cmdCursor - 1 + this.commands.length) % this.commands.length;
        sound.sfx('cursor');
      } else if (code === 'ArrowDown' || code === 'KeyS') {
        this.cmdCursor = (this.cmdCursor + 1) % this.commands.length;
        sound.sfx('cursor');
      } else if (code === 'KeyX' || code === 'KeyK' || code === 'Escape') {
        if (this.currentMemberIdx > 0) {
          this.currentMemberIdx--;
          this.pendingActions.pop();
          this.setupCommandsForCurrent();
          sound.sfx('cancel');
        }
      } else if (code === 'KeyZ' || code === 'KeyJ' || code === 'Enter' || code === 'Space') {
        const cmd = this.commands[this.cmdCursor];
        if (cmd.subMenu === 'shells') {
          const shells = this.availableShellsForCurrent();
          if (shells.length === 0) {
            sound.sfx('cancel');
            this.pushLog('该载具特殊炮弹仓为空！可在观江安全屋或黄岗村工坊补给装填。');
            return;
          }
          this.shellCursor = 0;
          this.phase = 'select_shell';
          sound.sfx('confirm');
        } else if (cmd.subMenu === 'item') {
          const usable = this.usableItems();
          if (usable.length === 0) {
            sound.sfx('cancel');
            this.pushLog('背包里没有可用的战斗道具！');
            return;
          }
          this.itemCursor = 0;
          this.phase = 'select_item';
          sound.sfx('confirm');
        } else if (cmd.subMenu === 'mount') {
          const res = toggleMount(this.state, this.bgStyle === 'desert');
          sound.sfx(res.ok ? 'mount' : 'cancel');
          this.pushLog(res.msg);
          this.setupCommandsForCurrent();
        } else if (cmd.subMenu === 'flee') {
          sound.sfx('confirm');
          this.onFinish({ outcome: 'fled' });
        } else if (cmd.needsTarget) {
          this.pendingShellId = null;
          this.targetCursor = this.firstAliveEnemyIdx();
          this.phase = 'select_target';
          sound.sfx('confirm');
        } else if (cmd.build) {
          const act = cmd.build(this.firstAliveEnemyIdx());
          if (!act) {
            sound.sfx('cancel');
            this.pushLog('弹药已耗尽！请使用便携炮弹箱或切换副炮。');
            return;
          }
          sound.sfx('confirm');
          this.commitMemberAction(act);
        }
      }
    } else if (this.phase === 'select_shell') {
      const shells = this.availableShellsForCurrent();
      if (code === 'ArrowUp' || code === 'KeyW') {
        this.shellCursor = (this.shellCursor - 1 + shells.length) % shells.length;
        sound.sfx('cursor');
      } else if (code === 'ArrowDown' || code === 'KeyS') {
        this.shellCursor = (this.shellCursor + 1) % shells.length;
        sound.sfx('cursor');
      } else if (code === 'KeyX' || code === 'KeyK' || code === 'Escape') {
        this.phase = 'select_cmd';
        sound.sfx('cancel');
      } else if (code === 'KeyZ' || code === 'KeyJ' || code === 'Enter' || code === 'Space') {
        const picked = shells[this.shellCursor];
        if (!picked) return;
        this.pendingShellId = picked.id;
        this.targetCursor = this.firstAliveEnemyIdx();
        this.phase = 'select_target';
        sound.sfx('confirm');
      }
    } else if (this.phase === 'select_target') {
      const alive = this.aliveEnemyIndices();
      if (code === 'ArrowUp' || code === 'KeyW' || code === 'ArrowLeft' || code === 'KeyA') {
        const pos = Math.max(0, alive.indexOf(this.targetCursor));
        this.targetCursor = alive[(pos - 1 + alive.length) % alive.length];
        sound.sfx('cursor');
      } else if (code === 'ArrowDown' || code === 'KeyS' || code === 'ArrowRight' || code === 'KeyD') {
        const pos = Math.max(0, alive.indexOf(this.targetCursor));
        this.targetCursor = alive[(pos + 1) % alive.length];
        sound.sfx('cursor');
      } else if (code === 'KeyX' || code === 'KeyK' || code === 'Escape') {
        this.phase = this.pendingShellId ? 'select_shell' : 'select_cmd';
        sound.sfx('cancel');
      } else if (code === 'KeyZ' || code === 'KeyJ' || code === 'Enter' || code === 'Space') {
        if (this.pendingShellId) {
          const m = this.currentMember();
          const tank = getMemberActiveTank(this.state, m)!;
          const meta = SPECIAL_SHELL_CATALOG[this.pendingShellId];
          const baseAtk = tank.mainGun?.atk ?? 150;
          sound.sfx('confirm');
          const shId = this.pendingShellId;
          this.pendingShellId = null;
          this.commitMemberAction({
            actorKind: 'human',
            actorId: m.id,
            speed: m.speed + 3,
            label: `${m.name}装填特殊弹——发射【${meta.name}】！！`,
            anim: meta.anim,
            targetIdx: this.targetCursor,
            targetAll: shId === 'smoke_shell',
            power: Math.round(baseAtk * meta.powerMult + m.driveSkill * 0.7),
            tankRef: tank,
            specialShellId: shId,
          });
          return;
        }

        const cmd = this.commands[this.cmdCursor];
        if (cmd.build) {
          const act = cmd.build(this.targetCursor);
          if (!act) {
            sound.sfx('cancel');
            this.pushLog('该武器弹药不足！');
            this.phase = 'select_cmd';
            return;
          }
          sound.sfx('confirm');
          this.commitMemberAction(act);
        }
      }
    } else if (this.phase === 'select_item') {
      const items = this.usableItems();
      if (code === 'ArrowUp' || code === 'KeyW') {
        this.itemCursor = (this.itemCursor - 1 + items.length) % items.length;
        sound.sfx('cursor');
      } else if (code === 'ArrowDown' || code === 'KeyS') {
        this.itemCursor = (this.itemCursor + 1) % items.length;
        sound.sfx('cursor');
      } else if (code === 'KeyX' || code === 'KeyK' || code === 'Escape') {
        this.phase = 'select_cmd';
        sound.sfx('cancel');
      } else if (code === 'KeyZ' || code === 'KeyJ' || code === 'Enter' || code === 'Space') {
        const it = items[this.itemCursor];
        const m = this.currentMember();
        sound.sfx('confirm');
        const isOffensiveItem = it.kind === 'grenade' || it.kind === 'gold_seal';
        this.commitMemberAction({
          actorKind: 'human',
          actorId: m.id,
          speed: m.speed + 6,
          label: `${m.name}使用了【${it.name}】！`,
          anim: isOffensiveItem ? 'grenade_arc' : 'repair_beam',
          targetIdx: this.firstAliveEnemyIdx(),
          targetAll: it.kind === 'grenade',
          power: it.power,
          itemId: it.id,
          inflictStatus: it.kind === 'gold_seal' ? 'cemented' : undefined,
        });
      }
    } else if (this.phase === 'victory' || this.phase === 'defeat') {
      if (code === 'KeyZ' || code === 'KeyJ' || code === 'Enter' || code === 'Space') {
        sound.sfx('confirm');
        if (this.phase === 'victory') {
          const boss = this.enemies.find((e) => e.isBounty);
          this.onFinish({ outcome: 'victory', bountyDefeatedId: boss?.bountyId });
        } else {
          this.onFinish({ outcome: 'defeat' });
        }
      }
    }
  }

  public handlePointer(cx: number, cy: number): void {
    // Top-right 1x/2x speed badge click
    if (cx >= 792 && cx <= 944 && cy >= 14 && cy <= 50) {
      this.battleSpeed = this.battleSpeed === 1 ? 2 : 1;
      sound.sfx('cursor');
      return;
    }

    if (this.phase === 'victory' || this.phase === 'defeat') {
      this.handleKey('Enter');
      return;
    }

    if (this.phase === 'select_cmd') {
      const maxRows = 6;
      const rowH = this.commands.length > 4 ? 19 : 22;
      const start = Math.max(0, Math.min(this.cmdCursor - 3, this.commands.length - maxRows));
      const slice = this.commands.slice(start, start + maxRows);
      for (let i = 0; i < slice.length; i++) {
        const ry = 408 + i * rowH;
        if (cx >= 22 && cx <= 286 && cy >= ry && cy <= ry + rowH - 1) {
          this.cmdCursor = start + i;
          this.handleKey('Enter');
          return;
        }
      }
    } else if (this.phase === 'select_shell') {
      const shells = this.availableShellsForCurrent().slice(0, 4);
      for (let i = 0; i < shells.length; i++) {
        const ry = 408 + i * 23;
        if (cx >= 22 && cx <= 560 && cy >= ry && cy <= ry + 22) {
          this.shellCursor = i;
          this.handleKey('Enter');
          return;
        }
      }
      if (cy < 370) this.handleKey('Escape');
    } else if (this.phase === 'select_item') {
      const allItems = this.usableItems();
      const iStart = Math.max(0, Math.min(this.itemCursor - 2, allItems.length - 4));
      const items = allItems.slice(iStart, iStart + 4);
      for (let i = 0; i < items.length; i++) {
        const ry = 408 + i * 23;
        if (cx >= 22 && cx <= 560 && cy >= ry && cy <= ry + 22) {
          this.itemCursor = iStart + i;
          this.handleKey('Enter');
          return;
        }
      }
      if (cy < 370) this.handleKey('Escape');
    } else if (this.phase === 'select_target') {
      // Click directly on enemy sprite OR enemy list row!
      for (let i = 0; i < this.enemies.length; i++) {
        const e = this.enemies[i];
        if (e.hp <= 0) continue;
        if (
          (cx >= e.x - 10 && cx <= e.x + e.w + 10 && cy >= e.y - 10 && cy <= e.y + e.h + 10) ||
          (cx >= 22 && cx <= 560 && cy >= 412 + i * 25 && cy <= 436 + i * 25)
        ) {
          this.targetCursor = i;
          this.handleKey('Enter');
          return;
        }
      }
    }
  }

  private usableItems() {
    const out: typeof this.state.items = [];
    for (const it of this.state.items) {
      if (it.reusable) continue;
      const reserved = this.pendingActions.filter((a) => a.itemId === it.id).length;
      const rem = it.count - reserved;
      if (rem > 0) out.push({ ...it, count: rem });
    }
    return out;
  }

  private commitMemberAction(act: QueuedAction): void {
    this.pendingActions.push(act);
    this.currentMemberIdx++;
    if (this.currentMemberIdx < this.controllableQueue.length) {
      this.setupCommandsForCurrent();
      this.phase = 'select_cmd';
    } else {
      this.buildFullRoundQueue();
      this.phase = 'executing';
      this.nextQueuedAction();
    }
  }

  private buildFullRoundQueue(): void {
    const bolt = this.state.party.find((p) => p.id === 'bolt' && p.inParty && p.hp > 0);
    if (bolt) {
      this.pendingActions.push({
        actorKind: 'dog',
        actorId: 'bolt',
        speed: getHumanSpeed(bolt),
        label: '【死机无头鬼影】从杨间脚下的影子里站起，黑爪狂暴撕裂！',
        anim: 'dog_fang',
        targetIdx: this.firstAliveEnemyIdx(),
        power: getHumanAtk(bolt),
      });
    }

    this.enemies.forEach((e, idx) => {
      if (e.hp <= 0) return;
      const tpl = ENEMIES[e.templateId];
      let roll = Math.random();
      let chosen = tpl.skills[0];
      for (const sk of tpl.skills) {
        if (roll <= sk.chance) {
          chosen = sk;
          break;
        }
        roll -= sk.chance;
      }
      const animMap = {
        bite: 'enemy_bite',
        laser: 'enemy_laser',
        shell: 'enemy_shell',
        sandstorm: 'enemy_sandstorm',
        drill_crush: 'enemy_drill',
      } as const;
      this.pendingActions.push({
        actorKind: 'enemy',
        actorId: String(idx),
        speed: (e.cemented ? Math.floor(e.speed * 0.5) : e.speed) + Math.floor(Math.random() * 5),
        label: `${e.name}发动了【${chosen.name}】！`,
        anim: animMap[chosen.anim],
        targetIdx: 0,
        targetAll: chosen.targetAll,
        power: Math.round(e.atk * chosen.mult),
      });
    });

    this.pendingActions.sort((a, b) => b.speed - a.speed);
  }

  private applyEndOfRoundBurns(): void {
    for (const e of this.enemies) {
      if (e.hp > 0 && e.burningTurns > 0) {
        e.burningTurns--;
        const burnDmg = Math.max(24, Math.round(e.maxHp * 0.06));
        e.hp = Math.max(0, e.hp - burnDmg);
        this.spawnBurst(e.x + e.w * 0.5, e.y + e.h * 0.5, 16, '#ff7b38', 110, true);
        this.addPopup(e.x + e.w * 0.4, e.y + 8, `灼烧 -${burnDmg}`, '#ff9442');
        this.pushLog(`${e.name}受到红鬼烛烛火缠身灼烧 (-${burnDmg})！`);
      }
      if (e.smokedTurns > 0) e.smokedTurns--;
    }

    // Relic Passive: 红色鬼烛护身灯 (hpRegen per round!)
    for (const m of getActiveParty(this.state)) {
      const regen = m.relic?.hpRegen ?? 0;
      if (m.hp > 0 && m.hp < m.maxHp && regen > 0) {
        const gain = Math.min(m.maxHp - m.hp, regen);
        m.hp += gain;
        const pos = this.memberScreenPos(m.id);
        this.addPopup(pos.x + 18, pos.y, `🕯+${gain} HP`, '#ff9cf5');
        this.pushLog(`【${m.relic!.name}】微光摇曳，${m.name}恢复了 ${gain} HP！`);
      }
    }
  }

  private nextQueuedAction(): void {
    if (this.enemies.every((e) => e.hp <= 0)) {
      this.enterVictory();
      return;
    }
    const humansAlive = getActiveParty(this.state).some((m) => !m.isDog && m.hp > 0);
    if (!humansAlive) {
      this.phase = 'defeat';
      this.pushLog('驭鬼者小队全员濒临死机，被紧急转移回了观江黄金安全屋……');
      return;
    }

    while (this.pendingActions.length > 0) {
      const next = this.pendingActions.shift()!;
      if (next.actorKind === 'enemy') {
        const e = this.enemies[Number(next.actorId)];
        if (!e || e.hp <= 0) continue;
      } else {
        const m = this.state.party.find((p) => p.id === next.actorId);
        if (!m || m.hp <= 0) continue;
      }
      this.beginActionExecution(next);
      return;
    }

    this.applyEndOfRoundBurns();
    if (this.enemies.every((e) => e.hp <= 0)) {
      this.enterVictory();
      return;
    }
    this.startTurnInput();
  }

  private beginActionExecution(act: QueuedAction): void {
    if (act.actorKind !== 'enemy' && !act.targetAll) {
      if (!this.enemies[act.targetIdx] || this.enemies[act.targetIdx].hp <= 0) {
        act.targetIdx = this.firstAliveEnemyIdx();
      }
    }

    if (act.specialShellId && act.tankRef) {
      if ((act.tankRef.specialShells[act.specialShellId] ?? 0) <= 0) {
        this.nextQueuedAction();
        return;
      }
      act.tankRef.specialShells[act.specialShellId]--;
    } else if (act.tankWeapon && act.tankWeapon.maxAmmo > 0) {
      if (act.tankWeapon.ammo <= 0) {
        this.pushLog(`${act.tankWeapon.name} 弹仓已空！`);
        this.nextQueuedAction();
        return;
      }
      act.tankWeapon.ammo = Math.max(0, act.tankWeapon.ammo - 1);
      if (act.anim === 'all_out_salvo' && act.tankRef?.se && act.tankRef.se.ammo > 0) {
        act.tankRef.se.ammo--;
      }
    }

    if (act.itemId) {
      const it = this.state.items.find((i) => i.id === act.itemId);
      if (!it || it.count <= 0) {
        this.nextQueuedAction();
        return;
      }
      it.count--;
    }

    this.activeAction = act;
    this.actionSubPhase = 'windup';
    this.actionTimer = act.cutIn ? 0.56 : 0.22;
    this.pushLog(act.label);

    if (act.cutIn) {
      this.cutInState = { who: act.cutIn.who, title: act.cutIn.title, timer: 0.58 };
      if (act.cutIn.who === 'kain') {
        this.crimsonDomainTimer = 1.45; // Activate Yang Jian's Crimson Ghost Domain!
      }
      sound.sfx('confirm');
    }

    if (act.actorKind === 'human' || act.actorKind === 'dog') {
      const id = act.actorId as CharacterId;
      const member = this.state.party.find((p) => p.id === id);
      if (member && !getMemberActiveTank(this.state, member)) {
        this.actorPoses.set(id, 'attack');
        this.actorDashX.set(id, -58);
      }
    } else {
      const e = this.enemies[Number(act.actorId)];
      if (e) e.lungeX = 38;
    }
  }

  private spawnWeaponVisuals(act: QueuedAction): number {
    const targets = act.targetAll
      ? this.enemies.filter((e) => e.hp > 0)
      : [this.enemies[act.targetIdx]].filter(Boolean);

    const tPos = act.tankRef ? this.tankScreenPos(act.tankRef) : { x: 668, y: 232, scale: 0.62 };
    const visCfg = act.tankRef
      ? TANK_VISUAL_MANIFEST[act.tankRef.visualId] ?? TANK_VISUAL_MANIFEST.azure_wolf
      : TANK_VISUAL_MANIFEST.azure_wolf;
    const effTankScale = tPos.scale;
    const muzzleX = tPos.x + visCfg.muzzleOffset.x * effTankScale;
    const muzzleY = tPos.y + visCfg.muzzleOffset.y * effTankScale;

    switch (act.anim) {
      case 'cannon_ap':
      case 'cannon_heavy':
      case 'shell_cement':
      case 'shell_napalm':
      case 'shell_smoke': {
        const heavy = act.anim !== 'cannon_ap';
        sound.sfx('cannon');
        if (act.tankRef) this.tankRecoils.set(act.tankRef.id, heavy ? 22 : 14);
        this.screenShake = heavy ? 14 : 9;
        const isCoffinShot = act.specialShellId === 'ap_shell' || act.anim === 'cannon_heavy';
        const flashCol =
          act.anim === 'shell_cement' ? '#ffd857' :
          act.anim === 'shell_napalm' ? '#ff6428' :
          act.anim === 'shell_smoke' ? '#e8f2ff' :
          isCoffinShot ? '#ff3b4e' : '#ffd86b';
        this.spawnBurst(muzzleX, muzzleY, heavy ? 32 : 22, flashCol, 220, true);
        this.rings.push({
          x: muzzleX,
          y: muzzleY,
          r: 6,
          maxR: heavy ? 68 : 46,
          life: 0.24,
          maxLife: 0.24,
          color: flashCol,
        });

        for (const t of targets) {
          this.projectiles.push({
            kind: act.anim === 'shell_cement' ? 'cement' : isCoffinShot ? 'coffin_spike' : heavy ? 'heavy_shell' : 'shell',
            x: muzzleX,
            y: muzzleY,
            sx: muzzleX,
            sy: muzzleY,
            tx: t.x + t.w * 0.5,
            ty: t.y + t.h * 0.5,
            arcH: act.anim === 'shell_cement' || act.anim === 'shell_smoke' ? 42 : 0,
            t: 0,
            dur: 0.27,
            color: flashCol,
          });
          if (isCoffinShot) {
            this.slashes.push({ kind: 'coffin_cross', x: t.x + t.w * 0.5, y: t.y + t.h * 0.48, life: 0.44, maxLife: 0.44 });
          }
        }
        return 0.29;
      }

      case 'mg_vulcan': {
        sound.sfx('mg');
        if (act.tankRef) this.tankRecoils.set(act.tankRef.id, 5);
        const subX = tPos.x + (visCfg.subGunOffset.x + 4) * effTankScale;
        const subY = tPos.y + (visCfg.subGunOffset.y + 12) * effTankScale;
        for (let i = 0; i < 12; i++) {
          const t = targets[i % targets.length];
          if (!t) continue;
          this.projectiles.push({
            kind: 'bullet',
            x: subX,
            y: subY,
            sx: subX,
            sy: subY + (Math.random() * 8 - 4),
            tx: t.x + t.w * (0.2 + Math.random() * 0.6),
            ty: t.y + t.h * (0.2 + Math.random() * 0.6),
            arcH: 0,
            t: -i * 0.032,
            dur: 0.16,
            color: '#ffee78',
          });
          this.particles.push({
            x: subX + 18 * effTankScale,
            y: subY - 3 * effTankScale,
            vx: 55 + Math.random() * 55,
            vy: -110 - Math.random() * 60,
            size: 4,
            life: 0.5,
            maxLife: 0.5,
            color: '#f5cc54',
            gravity: 420,
          });
        }
        return 0.46;
      }

      case 'se_missiles':
      case 'all_out_salvo': {
        sound.sfx('missile');
        if (act.tankRef) {
          this.seOpenTanks.add(act.tankRef.id);
          if (act.anim === 'all_out_salvo') {
            sound.sfx('cannon');
            this.tankRecoils.set(act.tankRef.id, 24);
            this.screenShake = 15;
          }
        }
        const seX = tPos.x + (visCfg.sePodOffset.x + 22) * effTankScale;
        const seY = tPos.y + (visCfg.sePodOffset.y + 4) * effTankScale;
        const count = act.anim === 'all_out_salvo' ? 8 : 6;
        for (let i = 0; i < count; i++) {
          const t = targets[i % targets.length];
          if (!t) continue;
          this.projectiles.push({
            kind: 'missile',
            x: seX,
            y: seY,
            sx: seX,
            sy: seY,
            tx: t.x + t.w * (0.2 + Math.random() * 0.6),
            ty: t.y + t.h * (0.25 + Math.random() * 0.55),
            arcH: 118 + (i % 3) * 32,
            t: -i * 0.055,
            dur: 0.44,
            color: '#ff6838',
          });
        }
        if (act.anim === 'all_out_salvo' && targets[0]) {
          const mt = targets[0];
          this.projectiles.push({
            kind: 'coffin_spike',
            x: muzzleX,
            y: muzzleY,
            sx: muzzleX,
            sy: muzzleY,
            tx: mt.x + mt.w * 0.5,
            ty: mt.y + mt.h * 0.45,
            arcH: 0,
            t: 0,
            dur: 0.28,
            color: '#ff2e44',
          });
          this.slashes.push({ kind: 'coffin_cross', x: mt.x + mt.w * 0.5, y: mt.y + mt.h * 0.45, life: 0.68, maxLife: 0.68 });
        }
        return 0.72;
      }

      case 'pistol_triple':
      case 'rifle_burst': {
        sound.sfx('mg');
        const origin = this.memberScreenPos(act.actorId as CharacterId);
        const gunY = origin.y + 38 * origin.scale;
        const isCrimsonSpear = act.anim === 'rifle_burst' && act.actorId === 'kain';
        if (isCrimsonSpear && targets[0]) {
          const mt = targets[0];
          this.crimsonDomainTimer = Math.max(this.crimsonDomainTimer, 1.35);
          this.projectiles.push({
            kind: 'laser',
            x: origin.x - 4,
            y: gunY,
            sx: origin.x - 4,
            sy: gunY,
            tx: mt.x + mt.w * 0.5,
            ty: mt.y + mt.h * 0.45,
            arcH: 0,
            t: 0,
            dur: 0.22,
            color: '#ff2e44',
          });
          this.slashes.push({ kind: 'coffin_cross', x: mt.x + mt.w * 0.5, y: mt.y + mt.h * 0.45, life: 0.46, maxLife: 0.46 });
          return 0.34;
        }
        // 纯灵异战斗：杨间鬼眼红光扣锁，其他驭鬼者直接以鬼雾/鬼域侵蚀
        const tg = targets[0];
        if (tg) {
          const cx = tg.x + tg.w * 0.5;
          const cy = tg.y + tg.h * 0.45;
          if (act.actorId === 'kain') {
            for (let i = 0; i < 3; i++) {
              this.projectiles.push({
                kind: 'laser',
                x: origin.x - 4,
                y: gunY - 6,
                sx: origin.x - 4,
                sy: gunY - 6,
                tx: cx,
                ty: cy + (i - 1) * 14,
                arcH: 0,
                t: -i * 0.06,
                dur: 0.18,
                color: '#ff3a52',
              });
            }
            this.spawnBurst(origin.x - 4, gunY - 6, 14, '#ff3a52', 120, true);
          } else {
            this.slashes.push({ kind: 'ghost_hands', x: cx, y: cy + 16, life: 0.42, maxLife: 0.42 });
            this.spawnBurst(cx, cy, 24, '#8ff2e6', 150, true);
            this.spawnBurst(cx, cy + 12, 16, '#5b4630', 120, false);
          }
        }
        return 0.34;
      }

      case 'soldier_combo': {
        sound.sfx('hit');
        const origin = this.memberScreenPos(act.actorId as CharacterId);
        const startX = origin.x + 16;
        const startY = origin.y + 34 * origin.scale;
        const t = targets[0];
        if (t) {
          const cx = t.x + t.w * 0.5;
          const cy = t.y + t.h * 0.48;
          // Zhang Han's Tattoo Demon Shadow rushing across battlefield + triple crimson claw tear!
          for (let k = 0; k < 10; k++) {
            const frac = k / 10;
            this.particles.push({
              x: startX + (cx - startX) * frac + (Math.random() - 0.5) * 18,
              y: startY + (cy - startY) * frac + (Math.random() - 0.5) * 20,
              vx: -110 - Math.random() * 80,
              vy: -30 + Math.random() * 60,
              size: 5 + Math.floor(Math.random() * 4),
              life: 0.42,
              maxLife: 0.42,
              color: k % 3 === 0 ? '#ff284e' : '#180d22',
              glow: k % 3 === 0,
            });
          }
          this.slashes.push({ kind: 'claw', x: cx, y: cy, life: 0.42, maxLife: 0.42 });
          this.slashes.push({ kind: 'ghost_hands', x: cx, y: cy + 20, life: 0.46, maxLife: 0.46 });
          this.spawnBurst(cx, cy, 32, '#ff284e', 220, true);
          this.spawnBurst(cx, cy, 22, '#140c1e', 160, false);
        }
        return 0.42;
      }

      case 'wrench_smash':
      case 'dog_fang': {
        sound.sfx('hit');
        const t = targets[0];
        if (t) {
          const cx = t.x + t.w * 0.5;
          const cy = t.y + t.h * 0.5;
          if (act.anim === 'dog_fang') {
            this.slashes.push({ kind: 'claw', x: cx, y: cy, life: 0.36, maxLife: 0.36 });
            this.spawnBurst(cx, cy, 28, '#ff2e46', 210, true);
            this.spawnBurst(cx, cy, 18, '#1a101c', 140, false);
          } else if (act.actorId === 'lin') {
            this.slashes.push({ kind: 'ghost_hands', x: cx, y: cy + 16, life: 0.44, maxLife: 0.44 });
            this.spawnBurst(cx, cy, 28, '#68e8d8', 175, true);
            this.spawnBurst(cx, cy + 10, 20, '#6e5238', 135, false);
          } else {
            this.slashes.push({ kind: 'gold_cube', x: cx, y: cy, life: 0.42, maxLife: 0.42 });
            this.spawnBurst(cx, cy, 26, '#ffd866', 180, true);
          }
        }
        return 0.32;
      }

      case 'grenade_arc': {
        sound.sfx('missile');
        const origin = this.memberScreenPos(act.actorId as CharacterId);
        for (const t of targets) {
          this.projectiles.push({
            kind: 'grenade',
            x: origin.x,
            y: origin.y + 24,
            sx: origin.x,
            sy: origin.y + 24,
            tx: t.x + t.w * 0.5,
            ty: t.y + t.h * 0.5,
            arcH: 98,
            t: 0,
            dur: 0.38,
            color: '#ffa23b',
          });
        }
        return 0.42;
      }

      case 'repair_beam': {
        sound.sfx('heal');
        const cx = tPos.x + 125 * effTankScale;
        const cy = tPos.y + 72 * effTankScale;
        this.slashes.push({ kind: 'gold_cube', x: cx, y: cy, life: 0.44, maxLife: 0.44 });
        this.spawnBurst(cx, cy, 34, '#ffd866', 150, true);
        this.rings.push({
          x: cx,
          y: cy,
          r: 10,
          maxR: 64,
          life: 0.34,
          maxLife: 0.34,
          color: '#ffe680',
        });
        return 0.36;
      }

      case 'enemy_laser':
      case 'enemy_shell':
      case 'enemy_sandstorm':
      case 'enemy_drill':
      case 'enemy_bite': {
        const e = this.enemies[Number(act.actorId)];
        const sx = e ? e.x + e.w - 10 : 220;
        const sy = e ? e.y + e.h * 0.42 : 240;
        const fielded = this.getFieldedTanks();
        const destPos = fielded.length > 0 ? this.tankScreenPos(fielded[0]) : { x: 696, y: 214, scale: 0.74 };
        const hitX = fielded.length > 0 ? destPos.x + 115 * destPos.scale : destPos.x + 42 * destPos.scale;
        const hitY = fielded.length > 0 ? destPos.y + 76 * destPos.scale : destPos.y + 52 * destPos.scale;
        if (act.anim === 'enemy_shell' || act.anim === 'enemy_drill') {
          sound.sfx('cannon');
          this.projectiles.push({
            kind: 'heavy_shell',
            x: sx,
            y: sy,
            sx,
            sy,
            tx: hitX,
            ty: hitY,
            arcH: act.anim === 'enemy_shell' ? 54 : 0,
            t: 0,
            dur: 0.28,
            color: '#ff5238',
          });
          return 0.3;
        }
        if (act.anim === 'enemy_sandstorm') {
          sound.sfx('explosion');
          // 青黑死城阴霾怒潮 + 鬼手抓摄！
          this.slashes.push({ kind: 'ghost_hands', x: hitX, y: hitY + 18, life: 0.52, maxLife: 0.52 });
          for (let i = 0; i < 56; i++) {
            this.particles.push({
              x: 160 + Math.random() * 360,
              y: 110 + Math.random() * 220,
              vx: 460 + Math.random() * 240,
              vy: -30 + Math.random() * 60,
              size: 5 + Math.floor(Math.random() * 5),
              life: 0.48,
              maxLife: 0.48,
              color: i % 3 === 0 ? '#7af5e6' : i % 2 === 0 ? '#1aa89c' : '#143840',
              glow: i % 3 === 0,
            });
          }
          return 0.48;
        }
        if (e?.templateId === 'bunker_guardian') {
          this.slashes.push({ kind: 'knock_echo', x: sx + 30, y: sy, life: 0.46, maxLife: 0.46 });
        }
        sound.sfx('mg');
        this.projectiles.push({
          kind: 'laser',
          x: sx,
          y: sy,
          sx,
          sy,
          tx: hitX,
          ty: hitY,
          arcH: 0,
          t: 0,
          dur: 0.2,
          color: '#ff4747',
        });
        return 0.24;
      }
    }
  }

  private resolveActionImpact(act: QueuedAction): void {
    this.seOpenTanks.clear();
    if (act.actorKind !== 'enemy') {
      this.actorPoses.set(act.actorId as CharacterId, 'idle');
      this.actorDashX.set(act.actorId as CharacterId, 0);
    } else {
      const e = this.enemies[Number(act.actorId)];
      if (e) e.lungeX = 0;
    }

    if (act.itemId && act.anim !== 'grenade_arc') {
      const it = this.state.items.find((i) => i.id === act.itemId);
      if (it?.kind === 'heal_human') {
        const target = getActiveParty(this.state)
          .filter((m) => m.hp > 0)
          .sort((a, b) => a.hp / a.maxHp - b.hp / b.maxHp)[0];
        if (target) {
          const heal = Math.min(target.maxHp - target.hp, act.power);
          target.hp += heal;
          const pos = this.memberScreenPos(target.id);
          this.addPopup(pos.x + 28, pos.y + 10, `+${heal}`, '#5df29b');
          this.pushLog(`${target.name}恢复了 ${heal} 点 HP！`);
        }
      } else if (it?.kind === 'heal_party') {
        for (const m of getActiveParty(this.state)) {
          if (m.hp <= 0) continue;
          const heal = Math.min(m.maxHp - m.hp, act.power);
          m.hp += heal;
          const pos = this.memberScreenPos(m.id);
          this.addPopup(pos.x + 24, pos.y + 8, `+${heal}`, '#5df29b');
        }
        this.pushLog(`全队存活驭鬼者恢复了 ${act.power} 点生命值，体内厉鬼躁动平息！`);
      } else if (it?.kind === 'candle_ward') {
        for (const e of this.enemies) {
          if (e.hp <= 0) continue;
          e.smokedTurns = Math.max(e.smokedTurns, 3);
          this.spawnBurst(e.x + e.w * 0.5, e.y + e.h * 0.5, 22, '#f0f6ff', 120, true);
          this.addPopup(e.x + e.w * 0.35, e.y - 12, '白鬼烛庇护!', '#ffffff');
        }
        const caster = this.state.party.find((p) => p.id === act.actorId);
        if (caster && caster.hp > 0) {
          const heal = Math.min(caster.maxHp - caster.hp, act.power);
          caster.hp += heal;
          const pos = this.memberScreenPos(caster.id);
          this.addPopup(pos.x + 24, pos.y + 10, `+${heal}`, '#e8f7ff');
        }
        this.pushLog('白色鬼烛摇曳燃烧！敌方全体杀人规律被偏转 3 回合！');
      } else if (it?.kind === 'repair_tank') {
        const targetTank =
          this.getFieldedTanks().sort((a, b) => a.sp / getTankMaxSp(a) - b.sp / getTankMaxSp(b))[0] ??
          this.state.tanks.find((t) => t.unlocked);
        if (targetTank) {
          const maxSp = getTankMaxSp(targetTank);
          const gain = Math.min(maxSp - targetTank.sp, act.power);
          targetTank.sp += gain;
          const tp = this.tankScreenPos(targetTank);
          this.addPopup(tp.x + 76, tp.y + 12, `+${gain} SP`, '#5df29b');
          this.pushLog(`【${targetTank.name}】修补了 ${gain} 点黄金隔绝度 (SP)！`);
        }
      } else if (it?.kind === 'ammo_pack') {
        for (const t of this.state.tanks.filter((x) => x.unlocked)) {
          if (t.mainGun) t.mainGun.ammo = Math.min(t.mainGun.maxAmmo, t.mainGun.ammo + 8);
          if (t.se) t.se.ammo = Math.min(t.se.maxAmmo, t.se.ammo + 4);
        }
        this.addPopup(680, 180, '+ALL AMMO', '#6ce8ff');
        this.pushLog('全载具编队的主武装与灵异阵列装填次数得到了补充！');
      }
      return;
    }

    if (act.anim === 'repair_beam') {
      const targetTank =
        this.getFieldedTanks().sort((a, b) => a.sp / getTankMaxSp(a) - b.sp / getTankMaxSp(b))[0] ??
        act.tankRef;
      if (targetTank) {
        const maxSp = getTankMaxSp(targetTank);
        const gain = Math.min(maxSp - targetTank.sp, act.power);
        targetTank.sp += gain;
        const tp = this.tankScreenPos(targetTank);
        this.addPopup(tp.x + 76, tp.y + 12, `+${gain} SP`, '#68f2df');
        this.pushLog(`冯全为【${targetTank.name}】抢修封堵了 ${gain} SP 黄金隔绝层！`);
      }
      return;
    }

    // Player / Ghost-Shadow Attack on Enemies (including Revival Backlash HP Cost & Supernatural Status Effects!)
    if (act.actorKind === 'human' || act.actorKind === 'dog') {
      const caster = this.state.party.find((p) => p.id === act.actorId);
      if (caster && caster.hp > 0) {
        if (act.hpCost && act.hpCost > 0) {
          const paid = Math.min(caster.hp - 1, act.hpCost);
          if (paid > 0) {
            caster.hp -= paid;
            const cpos = this.memberScreenPos(caster.id);
            this.addPopup(cpos.x + 18, cpos.y - 6, `反噬 -${paid}`, '#ff6b8b');
          }
        }
        if (act.selfHeal && act.selfHeal > 0) {
          const gain = Math.min(caster.maxHp - caster.hp, act.selfHeal);
          if (gain > 0) {
            caster.hp += gain;
            const cpos = this.memberScreenPos(caster.id);
            this.addPopup(cpos.x + 18, cpos.y - 6, `+${gain} HP`, '#5df29b');
          }
        }
      }

      const targets = act.targetAll
        ? this.enemies.filter((e) => e.hp > 0)
        : [this.enemies[act.targetIdx]].filter((e) => e && e.hp > 0);

      sound.sfx('explosion');
      this.screenShake = Math.max(this.screenShake, act.tankRef ? 14 : 7);

      for (const e of targets) {
        let mult = 0.92 + Math.random() * 0.18;
        const isCrit = Math.random() < (act.cutIn ? 0.35 : 0.14);
        if (isCrit) mult *= 1.38;
        if (act.anim === 'wrench_smash' && e.isMachine && act.cutIn) mult *= 1.25;

        const effectiveEnemyDef = e.cemented ? e.def * 0.55 : e.def;
        let defFactor = effectiveEnemyDef * 0.55;
        if (act.specialShellId === 'ap_shell') defFactor = effectiveEnemyDef * 0.15;
        else if (act.ignoreDefRatio) defFactor = effectiveEnemyDef * (1 - act.ignoreDefRatio) * 0.55;
        else if (act.anim === 'grenade_arc' || act.anim === 'soldier_combo') defFactor = effectiveEnemyDef * 0.25;

        const dmg = Math.max(8, Math.round((act.power - defFactor) * mult));
        e.hp = Math.max(0, e.hp - dmg);
        e.hurtTimer = 0.28;
        if (isCrit || dmg >= 220) {
          this.hitStopTimer = 0.042;
        }
        const cx = e.x + e.w * 0.5;
        const cy = e.y + e.h * 0.5;

        // Apply Mystery Revival Supernatural & Special Shell Status Effects!
        const applyCemented =
          act.specialShellId === 'cement_shell' ||
          act.inflictStatus === 'cemented' ||
          (act.actorKind === 'dog' && Math.random() < 0.25);
        if (applyCemented) {
          e.cemented = true;
          this.spawnBurst(cx, cy, 26, '#ffd857', 150, true);
          this.addPopup(
            cx - 32,
            e.y - 14,
            act.actorKind === 'dog' ? '死机停转! 压制↓' : '灵异压制! 防↓',
            '#ffe275'
          );
        } else if (act.specialShellId === 'napalm_shell') {
          e.burningTurns = 3;
          this.spawnBurst(cx, cy, 32, '#ff6a28', 190, true);
          this.addPopup(cx - 28, e.y - 14, '红烛缠身灼烧!', '#ff9442');
        } else if (act.specialShellId === 'smoke_shell' || act.inflictStatus === 'smoked') {
          e.smokedTurns = Math.max(e.smokedTurns, act.inflictStatus === 'smoked' ? 2 : 3);
          this.spawnBurst(cx, cy, 28, '#d8f6ff', 130, true);
          this.addPopup(cx - 28, e.y - 14, act.inflictStatus === 'smoked' ? '鬼雾遮蔽!' : '白鬼烛庇护!', '#ffffff');
        } else {
          this.spawnExplosion(cx, cy, act.tankRef ? 34 : 20);
        }

        this.rings.push({
          x: cx,
          y: cy,
          r: 10,
          maxR: act.tankRef ? 86 : 52,
          life: 0.28,
          maxLife: 0.28,
          color: dmg >= 150 ? '#ff6438' : '#ffd866',
        });
        this.addPopup(
          cx - (isCrit ? 34 : 18),
          e.y + 12,
          isCrit ? `★暴击 -${dmg}` : `-${dmg}`,
          isCrit ? '#ffe266' : dmg >= 150 ? '#ff6242' : '#fff3a8'
        );
        if (e.hp <= 0) {
          this.spawnExplosion(cx, cy, 48);
          this.pushLog(`【${e.name}】已被压制关押！`);
        } else if (e.templateId === 'wang_xiaoqiang' && !e.revivedOnce && e.hp <= e.maxHp * 0.35) {
          e.revivedOnce = true;
          if (e.cemented) {
            sound.sfx('heal');
            this.screenShake = Math.max(this.screenShake, 12);
            this.slashes.push({ kind: 'gold_cube', x: cx, y: cy, life: 0.6, maxLife: 0.6 });
            this.addPopup(cx - 52, e.y - 24, '★纯金封锁！死骨再生打断！', '#ffe266');
            this.pushLog('★ 液态纯金死死裹住王小强胸口的寄生鬼骷髅，不死缝合被彻底阻断！！');
          } else {
            sound.sfx('shock');
            this.screenShake = Math.max(this.screenShake, 14);
            const stitch = 260;
            e.hp = Math.min(e.maxHp, e.hp + stitch);
            this.spawnBurst(cx, cy, 30, '#42f59b', 165, true);
            this.addPopup(cx - 46, e.y - 24, `⚠鬼骷髅缝合 +${stitch}`, '#5df29b');
            this.pushLog(`⚠ 王小强胸口森白鬼骨疯狂蠕动，强行缝合致命伤 +${stitch} HP！`);
          }
        } else if (e.templateId === 'zhao_kaiming' && !e.revivedOnce && e.hp <= e.maxHp * 0.4) {
          e.revivedOnce = true;
          if (e.cemented) {
            sound.sfx('heal');
            this.screenShake = Math.max(this.screenShake, 12);
            this.slashes.push({ kind: 'gold_cube', x: cx, y: cy, life: 0.6, maxLife: 0.6 });
            this.addPopup(cx - 48, e.y - 24, '★黄金压制！许愿反噬！', '#ffe266');
            this.pushLog('★ 黄金法则隔绝了许愿鬼的扭曲干涉，赵开明的替死愿望失效了！');
          } else {
            sound.sfx('shock');
            this.screenShake = Math.max(this.screenShake, 14);
            const wishHeal = 220;
            e.hp = Math.min(e.maxHp, e.hp + wishHeal);
            this.spawnBurst(cx, cy, 32, '#b86cff', 170, true);
            this.addPopup(cx - 46, e.y - 24, `⚠许愿鬼替死 +${wishHeal}`, '#d99cff');
            this.pushLog(`⚠ 赵开明背后的许愿鬼咧嘴狞笑，扭曲现实强行续命 +${wishHeal} HP！`);
          }
        } else if (e.templateId === 'kronos_boss' && !e.revivedOnce && e.hp <= e.maxHp * 0.5) {
          // S级源头·饿死鬼半血【鬼婴回音复苏】检定！
          e.revivedOnce = true;
          if (e.cemented) {
            sound.sfx('heal');
            this.screenShake = Math.max(this.screenShake, 12);
            this.slashes.push({ kind: 'gold_cube', x: cx, y: cy, life: 0.65, maxLife: 0.65 });
            this.addPopup(cx - 56, e.y - 26, '★黄金封锁生效！复苏打断！', '#ffe266');
            this.pushLog('★ 液态纯金封魔层死死锁住源头，饿死鬼的【鬼婴回音复苏】被彻底压制打断！！');
          } else {
            sound.sfx('shock');
            this.screenShake = Math.max(this.screenShake, 16);
            const regen = 320;
            e.hp = Math.min(e.maxHp, e.hp + regen);
            this.slashes.push({ kind: 'ghost_hands', x: cx, y: e.y + e.h - 8, life: 0.68, maxLife: 0.68 });
            this.spawnBurst(cx, cy, 36, '#28e0cc', 180, true);
            this.addPopup(cx - 42, e.y - 26, `⚠源头复苏 +${regen}`, '#52f7e4');
            this.pushLog(`⚠ 饿死鬼腹中传出凄厉啼哭，青黑阴霾倒卷自愈 +${regen} HP！（用纯金封魔弹可压制）`);
          }
        }
      }
      return;
    }

    // Enemy Attack (checks White Ghost Candle protection first!)
    const attacker = this.enemies[Number(act.actorId)];
    if (attacker && attacker.smokedTurns > 0 && Math.random() < 0.45) {
      this.addPopup(660, 210, 'MISS (鬼烛规避)', '#e8f4ff');
      this.pushLog(`白鬼烛吸引偏转了杀人规律，${attacker.name}的袭击落空了！`);
      return;
    }

    const fieldedTanks = this.getFieldedTanks();
    if (fieldedTanks.length > 0) {
      const tankTargets = act.targetAll
        ? fieldedTanks
        : [fieldedTanks[Math.floor(Math.random() * fieldedTanks.length)]];
      sound.sfx('hit');
      this.screenShake = 11;

      for (const t of tankTargets) {
        const tankDef = getTankDefense(t);
        const dmg = Math.max(10, Math.round((act.power - tankDef * 0.52) * (0.9 + Math.random() * 0.2)));
        t.sp = Math.max(0, t.sp - dmg);
        this.tankRecoils.set(t.id, 8);
        const tp = this.tankScreenPos(t);
        this.spawnExplosion(tp.x + 115 * tp.scale, tp.y + 76 * tp.scale, 18);
        this.addPopup(tp.x + 80 * tp.scale, tp.y + 8, `-${dmg} SP`, '#ff8c4d');
        if (t.sp <= 0) {
          this.pushLog(`⚠ 【${t.name}】装甲片被打空，乘员被迫跳车步战！`);
        }
      }
    } else {
      const alive = getActiveParty(this.state).filter((m) => m.hp > 0);
      const targets = act.targetAll
        ? alive
        : [alive[Math.floor(Math.random() * alive.length)]].filter(Boolean);
      sound.sfx('hit');
      this.screenShake = 9;
      for (const m of targets) {
        const dmg = Math.max(5, Math.round((act.power - getHumanDef(m) * 0.6) * (0.9 + Math.random() * 0.2)));
        m.hp = Math.max(0, m.hp - dmg);
        const pos = this.memberScreenPos(m.id);
        // Relic Passive: 民国替死鬼镜信物 (undyingOnce saves at 1 HP!)
        if (m.hp <= 0 && m.relic?.undyingOnce && !this.undyingTriggered.has(m.id)) {
          this.undyingTriggered.add(m.id);
          m.hp = 1;
          this.actorPoses.set(m.id, 'hurt');
          this.slashes.push({ kind: 'gold_cube', x: pos.x + 42, y: pos.y + 44, life: 0.62, maxLife: 0.62 });
          this.addPopup(pos.x - 10, pos.y - 12, '★鬼镜替死锁血 1 HP!', '#ffe275');
          this.pushLog(`🪞 铜镜裂纹骤现替死倒影！【${m.relic.name}】护住${m.name}强行锁血 1 HP 不死！！`);
          continue;
        }
        this.actorPoses.set(m.id, m.hp > 0 ? 'hurt' : 'dead');
        this.spawnBurst(pos.x + 36, pos.y + 42, 16, '#ff6448', 140, true);
        this.addPopup(pos.x + 26, pos.y + 6, `-${dmg}`, '#ff5c47');
        if (m.hp <= 0) {
          this.pushLog(`${m.name}重伤倒下了！`);
        }
      }
    }
  }

  private enterVictory(): void {
    this.phase = 'victory';
    sound.playBgm('victory');
    if (!this.victoryRewardsShown) {
      this.victoryRewardsShown = true;
      const totalExp = this.enemies.reduce((s, e) => s + e.exp, 0);
      const rawGold = this.enemies.reduce((s, e) => s + e.gold, 0);
      const hasRental = this.state.tanks.some((t) => t.unlocked && t.isRental);
      const rentalCut = hasRental ? Math.floor(rawGold * 0.1) : 0;
      const netGold = rawGold - rentalCut;
      this.state.gold += netGold;
      const essenceGain = this.enemies.reduce(
        (s, e) =>
          s +
          (e.templateId === 'kronos_boss'
            ? 60
            : e.templateId === 'zhao_kaiming'
              ? 32
              : e.templateId === 'wang_xiaoqiang'
                ? 26
                : e.templateId === 'headless_fiend'
                  ? 20
                  : e.templateId === 'bunker_guardian'
                    ? 16
                    : 5),
        0
      );
      this.state.spiritEssence += essenceGain;
      const lvLogs = grantBattleExp(this.state, totalExp);
      this.logs = [
        hasRental
          ? `★ 胜利！经验+${totalExp}，配额+${netGold}G(已扣分成${rentalCut}G)，灵异媒介+${essenceGain}！`
          : `★ 战斗胜利！经验+${totalExp}，配额+${netGold} G，采集灵异媒介 +${essenceGain}！`,
      ];
      for (const l of lvLogs) this.pushLog(l);
      this.pushLog('按 Z / Enter 键返回地图……');
    }
  }

  public update(dt: number): void {
    if (this.hitStopTimer > 0) {
      this.hitStopTimer = Math.max(0, this.hitStopTimer - dt);
      return;
    }
    const spdDt = (this.phase === 'executing' || this.phase === 'intro') ? dt * this.battleSpeed : dt;
    this.animTime += dt;
    if (this.screenShake > 0) this.screenShake = Math.max(0, this.screenShake - spdDt * 52);
    for (const [tid, rec] of this.tankRecoils.entries()) {
      if (rec > 0) this.tankRecoils.set(tid, Math.max(0, rec - spdDt * 48));
    }
    if (this.crimsonDomainTimer > 0) this.crimsonDomainTimer = Math.max(0, this.crimsonDomainTimer - spdDt);
    if (this.cutInState) {
      this.cutInState.timer -= spdDt;
      if (this.cutInState.timer <= 0) this.cutInState = null;
    }

    // Low-SP (<35%) Damaged Vehicle Engine Smoke Plume!
    if (Math.random() < dt * 9) {
      for (const t of this.getFieldedTanks()) {
        const maxSp = getTankMaxSp(t);
        if (maxSp > 0 && t.sp > 0 && t.sp / maxSp < 0.35) {
          const tp = this.tankScreenPos(t);
          this.particles.push({
            x: tp.x + 185 * tp.scale + (Math.random() - 0.5) * 14,
            y: tp.y + 54 * tp.scale,
            vx: 16 + Math.random() * 16,
            vy: -38 - Math.random() * 24,
            size: 5 + Math.floor(Math.random() * 3),
            life: 0.65,
            maxLife: 0.65,
            color: Math.random() < 0.3 ? '#ff7438' : '#2d3140',
          });
        }
      }
    }

    for (const d of this.ambientDust) {
      d.x += d.spd * dt;
      if (d.x > SCREEN_W + 10) d.x = -10;
    }
    for (const fg of this.fogRibbons) {
      fg.x += fg.spd * dt;
      if (fg.x > SCREEN_W + 40) fg.x = -fg.w - 20;
    }

    // Dynamic 2.5D Battle Camera Zoom & Action Focus Interpolation!
    let targetZoom = 1.006 + Math.sin(this.animTime * 1.5) * 0.005;
    let targetFx = 480 + Math.sin(this.animTime * 0.9) * 8;
    let targetFy = 210;
    if (this.phase === 'select_target') {
      const te = this.enemies[this.targetCursor];
      if (te) {
        targetZoom = 1.032;
        targetFx = 360;
        targetFy = Math.max(185, Math.min(245, te.y + te.h * 0.5));
      }
    } else if (this.phase === 'executing' && this.activeAction) {
      targetZoom = this.activeAction.cutIn ? 1.068 : 1.045;
      targetFx = this.activeAction.actorKind === 'enemy' ? 565 : 375;
      targetFy = 224;
    }
    const camLerp = Math.min(1, dt * 5.2);
    this.camZoom += (targetZoom - this.camZoom) * camLerp;
    this.camFocusX += (targetFx - this.camFocusX) * camLerp;
    this.camFocusY += (targetFy - this.camFocusY) * camLerp;

    for (const e of this.enemies) {
      if (e.hurtTimer > 0) e.hurtTimer = Math.max(0, e.hurtTimer - spdDt);
    }
    for (const [id, pose] of this.actorPoses.entries()) {
      if (pose === 'hurt' && this.phase !== 'executing') {
        this.actorPoses.set(id, 'idle');
      }
    }

    for (let i = this.projectiles.length - 1; i >= 0; i--) {
      const p = this.projectiles[i];
      p.t += spdDt;
      if (p.t < 0) continue;
      const prog = Math.min(1, p.t / p.dur);
      p.x = p.sx + (p.tx - p.sx) * prog;
      p.y = p.sy + (p.ty - p.sy) * prog - Math.sin(prog * Math.PI) * p.arcH;

      if (p.kind === 'missile' || p.kind === 'heavy_shell' || p.kind === 'cement') {
        this.particles.push({
          x: p.x,
          y: p.y,
          vx: (Math.random() - 0.5) * 28,
          vy: (Math.random() - 0.5) * 28,
          size: p.kind === 'missile' ? 5 : 7,
          life: 0.24,
          maxLife: 0.24,
          color: p.kind === 'cement' ? '#c8d0de' : p.kind === 'missile' ? '#e8ecf5' : '#ff9442',
          glow: p.kind === 'heavy_shell',
        });
      }
      if (prog >= 1) {
        this.spawnBurst(p.tx, p.ty, 10, p.color, 130, p.kind !== 'cement');
        this.projectiles.splice(i, 1);
      }
    }

    for (let i = this.particles.length - 1; i >= 0; i--) {
      const pt = this.particles[i];
      pt.life -= spdDt;
      if (pt.life <= 0) {
        this.particles.splice(i, 1);
        continue;
      }
      if (pt.gravity) pt.vy += pt.gravity * spdDt;
      pt.x += pt.vx * spdDt;
      pt.y += pt.vy * spdDt;
    }

    for (let i = this.rings.length - 1; i >= 0; i--) {
      const rg = this.rings[i];
      rg.life -= spdDt;
      if (rg.life <= 0) {
        this.rings.splice(i, 1);
        continue;
      }
      const p = 1 - rg.life / rg.maxLife;
      rg.r = 8 + (rg.maxR - 8) * p;
    }

    for (let i = this.slashes.length - 1; i >= 0; i--) {
      this.slashes[i].life -= spdDt;
      if (this.slashes[i].life <= 0) this.slashes.splice(i, 1);
    }

    for (let i = this.popups.length - 1; i >= 0; i--) {
      const pop = this.popups[i];
      pop.life -= spdDt;
      pop.y += pop.vy * spdDt;
      pop.vy += 95 * spdDt;
      if (pop.life <= 0) this.popups.splice(i, 1);
    }

    if (this.phase === 'intro') {
      this.phaseTimer -= spdDt;
      if (this.phaseTimer <= 0) this.startTurnInput();
    } else if (this.phase === 'executing' && this.activeAction) {
      this.actionTimer -= spdDt;
      if (this.actionTimer <= 0) {
        if (this.actionSubPhase === 'windup') {
          this.actionSubPhase = 'travel';
          this.actionTimer = this.spawnWeaponVisuals(this.activeAction);
        } else if (this.actionSubPhase === 'travel') {
          this.resolveActionImpact(this.activeAction);
          this.actionSubPhase = 'impact';
          this.actionTimer = 0.36;
        } else {
          this.activeAction = null;
          this.nextQueuedAction();
        }
      }
    }
  }

  private spawnBurst(x: number, y: number, count: number, color: string, speed: number, glow = false): void {
    for (let i = 0; i < count; i++) {
      const ang = Math.random() * Math.PI * 2;
      const spd = speed * (0.3 + Math.random() * 0.8);
      this.particles.push({
        x,
        y,
        vx: Math.cos(ang) * spd,
        vy: Math.sin(ang) * spd,
        size: 3 + Math.floor(Math.random() * 4),
        life: 0.24 + Math.random() * 0.2,
        maxLife: 0.44,
        color,
        glow,
      });
    }
  }

  private spawnExplosion(x: number, y: number, count: number): void {
    const cols = ['#fff8d6', '#ffd257', '#ff6f38', '#c43228', '#544d5c'];
    for (let i = 0; i < count; i++) {
      const ang = Math.random() * Math.PI * 2;
      const spd = 40 + Math.random() * 210;
      this.particles.push({
        x: x + (Math.random() - 0.5) * 24,
        y: y + (Math.random() - 0.5) * 24,
        vx: Math.cos(ang) * spd,
        vy: Math.sin(ang) * spd,
        size: 5 + Math.floor(Math.random() * 9),
        life: 0.28 + Math.random() * 0.28,
        maxLife: 0.56,
        color: cols[i % cols.length],
        glow: i % 2 === 0,
      });
    }
  }

  private addPopup(x: number, y: number, text: string, color: string): void {
    this.popups.push({ x, y, vy: -82, text, color, life: 0.92 });
  }

  private memberScreenPos(id: CharacterId): { x: number; y: number; scale: number } {
    const dash = this.actorDashX.get(id) ?? 0;
    const hasTanks = this.getFieldedTanks().length > 0;
    // Cleanly scaled down (0.66 - 0.76) in a zero-overlap 4-point diagonal echelon!
    if (id === 'lin') return { x: 846 + dash, y: 188, scale: 0.70 };
    if (id === 'kain') return { x: 696 + dash, y: 214, scale: 0.74 };
    if (id === 'rex') return { x: 804 + dash, y: 238, scale: 0.72 };
    return { x: (hasTanks ? 498 : 574) + dash, y: 250, scale: 0.72 };
  }

  private firstAliveEnemyIdx(): number {
    return Math.max(0, this.enemies.findIndex((e) => e.hp > 0));
  }

  private aliveEnemyIndices(): number[] {
    const out: number[] = [];
    this.enemies.forEach((e, i) => {
      if (e.hp > 0) out.push(i);
    });
    return out;
  }

  public render(ctx: CanvasRenderingContext2D): void {
    ctx.save();
    // Clip battlefield viewport cleanly above HUD (0..376) so zoomed camera never bleeds under command box
    ctx.beginPath();
    ctx.rect(0, 0, SCREEN_W, 378);
    ctx.clip();

    if (this.screenShake > 0.3) {
      const sx = Math.round((Math.random() - 0.5) * this.screenShake * 2);
      const sy = Math.round((Math.random() - 0.5) * this.screenShake * 2);
      ctx.translate(sx, sy);
    }

    // Apply 2.5D Parallax Backdrop + Foreground World Camera Transform!
    const panX = (480 - this.camFocusX) * (this.camZoom - 1) * 2.2;
    const panY = (205 - this.camFocusY) * (this.camZoom - 1) * 1.6;
    this.drawBattlefieldBackdrop(ctx, panX, panY);

    ctx.save();
    ctx.translate(480 + panX, 205 + panY);
    ctx.scale(this.camZoom, this.camZoom);
    ctx.translate(-480, -205);

    // Low-lying drifting Dachang City cyan/crimson ground fog ribbons behind units
    for (const fg of this.fogRibbons) {
      ctx.fillStyle =
        this.crimsonDomainTimer > 0
          ? `rgba(210, 32, 54, ${fg.alpha * 1.25})`
          : `rgba(42, 148, 142, ${fg.alpha})`;
      ctx.beginPath();
      ctx.ellipse(fg.x + fg.w * 0.5, fg.y, fg.w * 0.5, fg.h * 0.5, 0, 0, Math.PI * 2);
      ctx.fill();
    }

    // Depth-sorted (painter's algorithm by footY!) rendering of ALL Enemies, Tanks & On-Foot Members!
    type DepthDrawable = { footY: number; draw: () => void };
    const sceneUnits: DepthDrawable[] = [];

    this.enemies.forEach((e, idx) => {
      if (e.hp <= 0) return;
      sceneUnits.push({
        footY: e.y + e.h,
        draw: () => {
          drawEnemySprite(ctx, e.spriteId, e.x + e.lungeX, e.y, this.animTime, e.hurtTimer > 0, e.renderScale, true);
          const barW = Math.min(156, Math.max(72, e.w * 0.78));
          const barX = Math.round(e.x + e.lungeX + (e.w - barW) * 0.5);
          drawGauge(ctx, barX, e.y - 10, barW, 6, e.hp, e.maxHp, e.isBounty ? '#ff4a38' : '#e8b343', '#ffe89c');

          // Boss Revival Threshold Notch (gives clear tactical timing for Golden Seal / Ghost Suppression!)
          const revRatio =
            e.templateId === 'wang_xiaoqiang'
              ? 0.35
              : e.templateId === 'zhao_kaiming'
                ? 0.4
                : e.templateId === 'kronos_boss'
                  ? 0.5
                  : 0;
          if (revRatio > 0 && !e.revivedOnce) {
            const notchX = Math.round(barX + barW * revRatio);
            ctx.fillStyle = e.cemented ? '#ffe266' : '#ff3850';
            ctx.fillRect(notchX - 1, e.y - 13, 2, 12);
          }

          const badges: string[] = [];
          if (e.cemented) badges.push('⛓封金');
          if (e.burningTurns > 0) badges.push('🔥红烛');
          if (e.smokedTurns > 0) badges.push('🕯白烛');
          if (revRatio > 0 && !e.revivedOnce) {
            badges.push(e.cemented ? '✓复苏已封' : '⚠复苏线');
          }
          if (badges.length > 0) {
            ctx.font = 'bold 11px "Microsoft YaHei", sans-serif';
            ctx.fillStyle = e.cemented ? '#ffe89c' : '#ff9aa8';
            ctx.fillText(badges.join(' '), barX, e.y - 16);
          }

          if (this.phase === 'select_target' && this.targetCursor === idx) {
            const bounce = Math.round(Math.sin(this.animTime * 10) * 4);
            ctx.font = 'bold 17px sans-serif';
            ctx.fillStyle = '#fff59e';
            ctx.fillText('▶', e.x - 20 + bounce, e.y + e.h * 0.5);
          }
        },
      });
    });

    const fieldedTanks = this.getFieldedTanks();
    for (const tank of fieldedTanks) {
      const pos = this.tankScreenPos(tank);
      const rec = this.tankRecoils.get(tank.id) ?? 0;
      const seOpen = this.seOpenTanks.has(tank.id);
      const driver = getActiveParty(this.state).find((m) => m.assignedTankId === tank.id);
      const isAct = this.phase === 'select_cmd' && getMemberActiveTank(this.state, this.currentMember())?.id === tank.id;
      const footY = pos.y + 122 * pos.scale;

      sceneUnits.push({
        footY,
        draw: () => {
          drawTankSideView(ctx, tank, pos.x, pos.y, this.animTime, rec, seOpen, pos.scale, true);
          // Sleek driver & active turn indicator tag
          const tagX = Math.round(pos.x + 42 * pos.scale);
          const tagY = Math.round(pos.y - 4 + (isAct ? Math.sin(this.animTime * 8) * 2.5 : 0));
          if (isAct) {
            ctx.fillStyle = 'rgba(12, 24, 22, 0.85)';
            ctx.fillRect(tagX - 4, tagY - 12, 118, 16);
            ctx.strokeStyle = '#5df29b';
            ctx.lineWidth = 1;
            ctx.strokeRect(tagX - 4, tagY - 12, 118, 16);
            ctx.fillStyle = '#5df29b';
            ctx.font = 'bold 11px "Microsoft YaHei", sans-serif';
            ctx.fillText(fitTextPx(ctx, `▼ ${driver ? driver.name + '·' : ''}${tank.name}`, 110), tagX, tagY);
          } else if (driver) {
            ctx.fillStyle = 'rgba(12, 16, 26, 0.68)';
            ctx.fillRect(tagX, tagY - 10, 56, 13);
            ctx.fillStyle = '#cfd8eb';
            ctx.font = '10px "Microsoft YaHei", sans-serif';
            ctx.fillText(`[${driver.name}]`, tagX + 5, tagY);
          }
        },
      });
    }

    for (const m of getActiveParty(this.state)) {
      if (this.bgStyle === 'desert' && getMemberActiveTank(this.state, m)) continue;
      const pos = this.memberScreenPos(m.id);
      const pose = m.hp <= 0 ? 'dead' : (this.actorPoses.get(m.id) ?? 'idle');
      const approxH = (m.isDog ? 127 : 120) * pos.scale;
      const isAct = this.phase === 'select_cmd' && this.currentMember()?.id === m.id;

      sceneUnits.push({
        footY: pos.y + approxH,
        draw: () => {
          drawBattlePartyMember(ctx, m.id, pos.x, pos.y, this.animTime, pose, pos.scale, true);
          if (isAct) {
            const bounce = Math.round(Math.sin(this.animTime * 8) * 3);
            ctx.fillStyle = '#5df29b';
            ctx.font = 'bold 12px "Microsoft YaHei", sans-serif';
            ctx.fillText(`▼ ${m.name}`, pos.x + 14, pos.y - 5 + bounce);
          }
        },
      });
    }

    sceneUnits.sort((a, b) => a.footY - b.footY);
    for (const u of sceneUnits) u.draw();

    // 3. VFX Rings, Custom Supernatural Slashes, Projectiles & Particles
    for (const rg of this.rings) {
      ctx.save();
      ctx.globalAlpha = Math.max(0, rg.life / rg.maxLife);
      ctx.strokeStyle = rg.color;
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.arc(rg.x, rg.y, rg.r, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
    }

    for (const sl of this.slashes) {
      const ratio = Math.max(0, sl.life / sl.maxLife);
      const prog = 1 - ratio;
      ctx.save();
      ctx.globalAlpha = Math.min(1, ratio * 1.4);

      if (sl.kind === 'claw') {
        // 死机无头鬼影：三道黑红撕裂爪痕
        for (let k = -1; k <= 1; k++) {
          const ox = k * 20;
          const oy = k * 8;
          ctx.strokeStyle = '#180c18';
          ctx.lineWidth = 8;
          ctx.beginPath();
          ctx.moveTo(sl.x + ox + 36, sl.y + oy - 44);
          ctx.lineTo(sl.x + ox - 36, sl.y + oy + 44);
          ctx.stroke();

          ctx.strokeStyle = '#ff2846';
          ctx.lineWidth = 3.5;
          ctx.beginPath();
          ctx.moveTo(sl.x + ox + 34, sl.y + oy - 42);
          ctx.lineTo(sl.x + ox - 34, sl.y + oy + 42);
          ctx.stroke();
        }
      } else if (sl.kind === 'coffin_cross') {
        // 杨间 / 五秒计划：猩红十字鬼域封锁斩 + 锈迹棺材钉钉入残影
        ctx.globalCompositeOperation = 'lighter';
        const span = 52 + prog * 36;
        ctx.strokeStyle = '#ff2e46';
        ctx.lineWidth = 5;
        ctx.beginPath();
        ctx.moveTo(sl.x - span, sl.y - span * 0.45);
        ctx.lineTo(sl.x + span, sl.y + span * 0.45);
        ctx.moveTo(sl.x - span, sl.y + span * 0.45);
        ctx.lineTo(sl.x + span, sl.y - span * 0.45);
        ctx.stroke();

        ctx.strokeStyle = '#ffe082';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.arc(sl.x, sl.y, 18 + prog * 34, 0, Math.PI * 2);
        ctx.stroke();
      } else if (sl.kind === 'gold_cube') {
        // 王小明：24K纯金符文关押矩阵
        const sz = 28 + Math.sin(prog * Math.PI) * 14;
        ctx.strokeStyle = '#ffd857';
        ctx.lineWidth = 3;
        ctx.strokeRect(sl.x - sz, sl.y - sz, sz * 2, sz * 2);
        ctx.strokeStyle = '#fff5b8';
        ctx.lineWidth = 1.5;
        ctx.save();
        ctx.translate(sl.x, sl.y);
        ctx.rotate(prog * 1.8);
        ctx.strokeRect(-sz * 0.72, -sz * 0.72, sz * 1.44, sz * 1.44);
        ctx.restore();
      } else if (sl.kind === 'knock_echo') {
        // 敲门鬼老人：“咚……咚咚……”必死声波涟漪
        for (let k = 0; k < 2; k++) {
          const r = 16 + ((prog + k * 0.25) % 1) * 76;
          ctx.strokeStyle = k === 0 ? '#cfd8e6' : '#ff4252';
          ctx.lineWidth = 2.5;
          ctx.beginPath();
          ctx.arc(sl.x, sl.y, r, 0, Math.PI * 2);
          ctx.stroke();
        }
        ctx.font = 'bold 18px "Microsoft YaHei", sans-serif';
        ctx.fillStyle = '#e6edf7';
        ctx.fillText('咚……咚咚……', sl.x - 10 + prog * 48, sl.y - 24 - prog * 18);
      } else if (sl.kind === 'ghost_hands') {
        // S级饿死鬼：脚下青黑阴霾涌出密集鬼手抓摄！
        for (let k = -2; k <= 2; k++) {
          const hx = sl.x + k * 34;
          const rise = Math.sin(Math.min(1, prog * 1.5) * Math.PI) * 38;
          ctx.fillStyle = '#0e282e';
          ctx.fillRect(hx - 5, sl.y - rise, 10, rise + 6);
          ctx.strokeStyle = '#4ef2de';
          ctx.lineWidth = 2;
          ctx.beginPath();
          ctx.moveTo(hx - 8, sl.y - rise - 6);
          ctx.lineTo(hx, sl.y - rise);
          ctx.lineTo(hx + 8, sl.y - rise - 6);
          ctx.stroke();
        }
      }
      ctx.restore();
    }

    for (const p of this.projectiles) {
      if (p.t < 0) continue;
      ctx.save();
      if (p.kind === 'coffin_spike') {
        // 飞射而出的锈迹棺材钉（缠绕猩红金电弧）
        const px = Math.round(p.x);
        const py = Math.round(p.y);
        ctx.fillStyle = '#ff2842';
        ctx.fillRect(px - 18, py - 5, 36, 10);
        ctx.fillStyle = '#6e3426';
        ctx.beginPath();
        ctx.moveTo(px - 22, py);
        ctx.lineTo(px + 14, py - 4);
        ctx.lineTo(px + 18, py - 7);
        ctx.lineTo(px + 18, py + 7);
        ctx.lineTo(px + 14, py + 4);
        ctx.closePath();
        ctx.fill();
        ctx.fillStyle = '#ffe278';
        ctx.fillRect(px - 6, py - 2, 16, 2);
      } else {
        if (p.kind !== 'cement') ctx.globalCompositeOperation = 'lighter';
        if (p.kind === 'laser') {
          ctx.strokeStyle = p.color;
          ctx.lineWidth = 4;
          ctx.beginPath();
          ctx.moveTo(p.sx, p.sy);
          ctx.lineTo(p.x, p.y);
          ctx.stroke();
        } else if (p.kind === 'heavy_shell' || p.kind === 'missile' || p.kind === 'cement') {
          ctx.fillStyle = p.color;
          ctx.fillRect(Math.round(p.x - 8), Math.round(p.y - 4), 16, 8);
          ctx.fillStyle = '#ffffff';
          ctx.fillRect(Math.round(p.x - 5), Math.round(p.y - 2), 9, 4);
        } else {
          ctx.fillStyle = p.color;
          ctx.fillRect(Math.round(p.x - 5), Math.round(p.y - 2), 10, 5);
        }
      }
      ctx.restore();
    }

    for (const pt of this.particles) {
      ctx.save();
      if (pt.glow) ctx.globalCompositeOperation = 'lighter';
      ctx.globalAlpha = Math.max(0, pt.life / pt.maxLife);
      ctx.fillStyle = pt.color;
      ctx.fillRect(Math.round(pt.x), Math.round(pt.y), pt.size, pt.size);
      ctx.restore();
    }

    ctx.font = 'bold 20px "Microsoft YaHei", sans-serif';
    for (const pop of this.popups) {
      ctx.strokeStyle = '#120e18';
      ctx.lineWidth = 4;
      ctx.strokeText(pop.text, Math.round(pop.x), Math.round(pop.y));
      ctx.fillStyle = pop.color;
      ctx.fillText(pop.text, Math.round(pop.x), Math.round(pop.y));
    }

    // End zoomed world camera transform before screen-space UI overlays!
    ctx.restore();

    if (this.cutInState) {
      drawCutInBanner(
        ctx,
        this.cutInState.who,
        this.cutInState.title,
        1 - this.cutInState.timer / 0.56
      );
    }

    this.drawBattleScreenTopOverlays(ctx);

    ctx.restore();
    this.renderHud(ctx);
  }

  private drawBattlefieldBackdrop(ctx: CanvasRenderingContext2D, panX: number, panY: number): void {
    const bgAsset =
      this.bgStyle === 'bunker' ? 'bg_bunker' : this.bgStyle === 'mansion' ? 'bg_mansion' : 'bg_desert';
    const bgImg = getAssetImage(bgAsset);
    if (bgImg) {
      ctx.save();
      // 2.5D Parallax: Background city/courtyard moves at 0.52x camera pan with slight overscan so edges never show!
      const bgScale = 1.0 + (this.camZoom - 1.0) * 0.52;
      ctx.translate(480 + panX * 0.52, 190 + panY * 0.52);
      ctx.scale(bgScale, bgScale);
      ctx.imageSmoothingEnabled = false;
      ctx.drawImage(bgImg, -496, -198, 992, 396);

      // Flickering eerie red streetlamp / funeral-lantern halos!
      if (this.bgStyle === 'desert' || this.bgStyle === 'mansion') {
        ctx.globalCompositeOperation = 'lighter';
        const flicker = 0.65 + 0.35 * Math.sin(this.animTime * 9.5) * Math.cos(this.animTime * 4.1);
        const lamps =
          this.bgStyle === 'mansion'
            ? [[-96, -12, 34], [96, -12, 34], [362, -28, 38], [442, -36, 40]]
            : [[-196, -56, 36], [48, -18, 28], [166, -58, 36]];
        for (const [lx, ly, r] of lamps) {
          const g = ctx.createRadialGradient(lx, ly, 2, lx, ly, r);
          g.addColorStop(0, `rgba(255, 62, 68, ${0.34 * flicker})`);
          g.addColorStop(1, 'rgba(255, 40, 50, 0)');
          ctx.fillStyle = g;
          ctx.fillRect(lx - r, ly - r, r * 2, r * 2);
        }
      }
      ctx.restore();
    } else {
      ctx.fillStyle = '#2a1c2e';
      ctx.fillRect(0, 0, 960, 380);
    }

    ctx.fillStyle = this.bgStyle === 'bunker' ? 'rgba(130, 235, 255, 0.25)' : 'rgba(120, 238, 224, 0.24)';
    for (const d of this.ambientDust) {
      ctx.fillRect(Math.round(d.x), Math.round(d.y), d.sz, d.sz);
    }

    // Yang Jian's 5-Layer Crimson Ghost Domain Overlay (五层猩红鬼域演出!)
    if (this.crimsonDomainTimer > 0) {
      const alpha = Math.min(0.42, this.crimsonDomainTimer * 0.35);
      ctx.save();
      ctx.fillStyle = `rgba(210, 18, 36, ${alpha})`;
      ctx.fillRect(0, 0, 960, 380);
      ctx.strokeStyle = `rgba(255, 80, 90, ${alpha * 1.9})`;
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.ellipse(480, 92, 22, 46, 0, 0, Math.PI * 2);
      ctx.stroke();
      ctx.fillStyle = `rgba(255, 220, 120, ${alpha * 1.9})`;
      ctx.beginPath();
      ctx.ellipse(480, 92, 6, 24, 0, 0, Math.PI * 2);
      ctx.fill();

      ctx.strokeStyle = `rgba(255, 110, 125, ${alpha * 1.7})`;
      ctx.lineWidth = 2;
      for (const side of [-1, 1]) {
        ctx.beginPath();
        ctx.moveTo(480 + side * 22, 92);
        ctx.lineTo(480 + side * 88, 72 + Math.sin(this.animTime * 28) * 10);
        ctx.lineTo(480 + side * 165, 114);
        ctx.lineTo(480 + side * 260, 86);
        ctx.stroke();
      }
      ctx.restore();
    }
  }

  private drawBattleScreenTopOverlays(ctx: CanvasRenderingContext2D): void {
    if (this.isBossBattle && this.enemies[0]) {
      drawWindow(ctx, 16, 12, 360, 36, 'rust');
      ctx.font = 'bold 14px "Microsoft YaHei", sans-serif';
      ctx.fillStyle = '#ffd875';
      const prefix = this.enemies[0].templateId === 'kronos_boss' ? 'S级灭城档案 ★ ' : '高危灵异首领 ★ ';
      ctx.fillText(fitTextPx(ctx, `${prefix}${this.enemies[0].name}`, 332), 28, 35);
    }

    // Tactical Turn-Order Preview Strip (行动顺位条)
    const orderEntries: { name: string; speed: number; isEnemy: boolean }[] = [];
    for (const m of getActiveParty(this.state)) {
      if (m.hp > 0) {
        orderEntries.push({ name: m.name, speed: getHumanSpeed(m), isEnemy: false });
      }
    }
    for (const e of this.enemies) {
      if (e.hp > 0) {
        orderEntries.push({
          name: e.name.replace(/^[SAB][+-]?级[^·]*·/, '').replace(/\(.*$/, '').trim(),
          speed: e.cemented ? Math.floor(e.speed * 0.5) : e.speed,
          isEnemy: true,
        });
      }
    }
    orderEntries.sort((a, b) => b.speed - a.speed);

    ctx.save();
    const stripX = this.isBossBattle ? 386 : 16;
    const stripW = this.isBossBattle ? 400 : 480;
    ctx.fillStyle = 'rgba(12, 16, 26, 0.82)';
    ctx.fillRect(stripX, 14, stripW, 28);
    ctx.strokeStyle = 'rgba(110, 140, 185, 0.55)';
    ctx.lineWidth = 1;
    ctx.strokeRect(stripX, 14, stripW, 28);

    ctx.font = 'bold 11px "Microsoft YaHei", sans-serif';
    ctx.fillStyle = '#9ad8ff';
    ctx.fillText('顺位:', stripX + 8, 32);
    let tx = stripX + 44;
    for (const ent of orderEntries.slice(0, 6)) {
      const txt = ent.name.slice(0, 4);
      const tw = ctx.measureText(txt).width + 10;
      if (tx + tw > stripX + stripW - 6) break;
      ctx.fillStyle = ent.isEnemy ? 'rgba(165, 36, 48, 0.78)' : 'rgba(28, 86, 72, 0.78)';
      ctx.fillRect(tx, 18, tw, 20);
      ctx.fillStyle = ent.isEnemy ? '#ffd2d6' : '#c8ffe0';
      ctx.fillText(txt, tx + 5, 32);
      tx += tw + 5;
    }

    // Top-Right Clickable Battle Speed Pill (1x / 2x)
    ctx.fillStyle = this.battleSpeed === 2 ? 'rgba(138, 42, 34, 0.9)' : 'rgba(16, 22, 34, 0.84)';
    ctx.fillRect(796, 14, 148, 28);
    ctx.strokeStyle = this.battleSpeed === 2 ? '#ffe275' : '#58688a';
    ctx.lineWidth = 1.5;
    ctx.strokeRect(796, 14, 148, 28);
    ctx.font = 'bold 12px "Microsoft YaHei", sans-serif';
    ctx.fillStyle = this.battleSpeed === 2 ? '#fff5b8' : '#cfd8eb';
    ctx.fillText(`⚡ 速度: ${this.battleSpeed}x (Shift)`, 810, 32);
    ctx.restore();
  }

  private renderHud(ctx: CanvasRenderingContext2D): void {
    // Right Fleet & Squad Compact Status Window (supports up to 4 party + 3 tanks cleanly!)
    drawWindow(ctx, 584, 376, 362, 154, 'blue');
    ctx.font = 'bold 12px "Microsoft YaHei", sans-serif';

    const party = getActiveParty(this.state);
    let py = 398;
    const rowStep = party.length >= 4 ? 32 : 38;

    for (const m of party) {
      const activeTurn = this.phase === 'select_cmd' && this.currentMember()?.id === m.id;
      const tank = this.bgStyle !== 'desert' ? undefined : getMemberActiveTank(this.state, m);
      ctx.fillStyle = m.hp <= 0 ? '#9e5858' : activeTurn ? '#ffe875' : '#f0ebe0';
      if (tank) {
        const maxSp = getTankMaxSp(tank);
        ctx.fillText(`${m.name} [${tank.name}]`, 600, py);
        ctx.fillStyle = '#7ee2ff';
        ctx.fillText(`SP ${tank.sp}/${maxSp}`, 816, py);
        drawGauge(ctx, 600, py + 4, 330, 6, tank.sp, maxSp, '#3db8e8', '#a8f2ff');
      } else {
        ctx.fillText(`${m.name} Lv.${m.level}`, 600, py);
        ctx.fillText(`HP ${m.hp}/${m.maxHp}`, 820, py);
        drawGauge(ctx, 600, py + 4, 330, 6, m.hp, m.maxHp, m.isDog ? '#e0a23a' : '#42cc82', '#a8ffd0');
      }
      py += rowStep;
    }

    // Left / Center Command & Log Window
    if (this.phase === 'select_cmd') {
      drawWindow(ctx, 14, 376, 560, 154, 'gold');
      const m = this.currentMember();
      const tank = this.bgStyle !== 'desert' ? undefined : getMemberActiveTank(this.state, m);
      ctx.font = 'bold 14px "Microsoft YaHei", sans-serif';
      ctx.fillStyle = '#ffd875';
      ctx.fillText(
        `▶ ${m.name} 的指令 (${tank ? `载具: ${tank.name}` : '徒步灵异战'})`,
        30,
        401
      );

      const maxRows = 6;
      const rowH = this.commands.length > 4 ? 19 : 22;
      ctx.font = this.commands.length > 4 ? '13px "Microsoft YaHei", sans-serif' : '14px "Microsoft YaHei", sans-serif';
      const start = Math.max(0, Math.min(this.cmdCursor - 3, this.commands.length - maxRows));
      const slice = this.commands.slice(start, start + maxRows);
      slice.forEach((cmd, i) => {
        const idx = start + i;
        const sel = idx === this.cmdCursor;
        if (sel) {
          ctx.fillStyle = 'rgba(255, 216, 117, 0.14)';
          ctx.fillRect(26, 408 + i * rowH, 252, rowH - 1);
        }
        ctx.fillStyle = sel ? '#fff6b3' : '#d2d9e8';
        ctx.fillText(fitTextPx(ctx, `${sel ? '▶ ' : '   '}${cmd.label}`, 248), 30, 422 + i * rowH);
      });

      const curCmd = this.commands[this.cmdCursor];
      if (curCmd) {
        ctx.strokeStyle = 'rgba(255,255,255,0.12)';
        ctx.beginPath();
        ctx.moveTo(290, 408);
        ctx.lineTo(290, 514);
        ctx.stroke();

        ctx.fillStyle = '#9ad8ff';
        ctx.font = '13px "Microsoft YaHei", sans-serif';
        wrapLinesPx(ctx, curCmd.desc, 258).slice(0, 4).forEach((ln, idx) => {
          ctx.fillText(ln, 304, 428 + idx * 20);
        });
      }
    } else if (this.phase === 'select_shell') {
      drawWindow(ctx, 14, 376, 560, 154, 'rust');
      ctx.font = 'bold 14px "Microsoft YaHei", sans-serif';
      ctx.fillStyle = '#ffd875';
      ctx.fillText('选择装填特殊炮弹 (Z确认 / X返回):', 30, 401);
      ctx.font = '14px "Microsoft YaHei", sans-serif';
      const shells = this.availableShellsForCurrent();
      shells.slice(0, 4).forEach((sh, i) => {
        const sel = i === this.shellCursor;
        ctx.fillStyle = sel ? '#fff6b3' : '#d2d9e8';
        ctx.fillText(
          fitTextPx(ctx, `${sel ? '▶ ' : '   '}${sh.name} x${sh.count}  —  ${sh.desc}`, 522),
          30,
          426 + i * 23
        );
      });
    } else if (this.phase === 'select_item') {
      drawWindow(ctx, 14, 376, 560, 154, 'gold');
      ctx.font = 'bold 14px "Microsoft YaHei", sans-serif';
      ctx.fillStyle = '#ffd875';
      const items = this.usableItems();
      ctx.fillText(`选择灵异道具 (${this.itemCursor + 1}/${items.length} · ↑↓翻页 · Z确认 / X返回):`, 30, 401);
      ctx.font = '14px "Microsoft YaHei", sans-serif';
      const iStart = Math.max(0, Math.min(this.itemCursor - 2, items.length - 4));
      items.slice(iStart, iStart + 4).forEach((it, idx) => {
        const realIdx = iStart + idx;
        const sel = realIdx === this.itemCursor;
        if (sel) {
          ctx.fillStyle = 'rgba(255, 216, 117, 0.14)';
          ctx.fillRect(26, 411 + idx * 23, 532, 20);
        }
        ctx.fillStyle = sel ? '#fff6b3' : '#d2d9e8';
        ctx.fillText(
          fitTextPx(ctx, `${sel ? '▶ ' : '   '}${it.name} x${it.count}  —  ${it.desc}`, 522),
          30,
          426 + idx * 23
        );
      });
    } else if (this.phase === 'select_target') {
      drawWindow(ctx, 14, 376, 560, 154, 'rust');
      ctx.font = 'bold 14px "Microsoft YaHei", sans-serif';
      ctx.fillStyle = '#ffd875';
      ctx.fillText('选择攻击目标 (方向键切换 / Z开火 / X返回):', 30, 401);
      ctx.font = '14px "Microsoft YaHei", sans-serif';
      this.enemies.forEach((e, i) => {
        if (e.hp <= 0) return;
        const sel = i === this.targetCursor;
        const tag = e.isBounty ? '[S级源头]' : e.templateId === 'bunker_guardian' ? '[A级厉鬼]' : '[灵异个体]';
        ctx.fillStyle = sel ? '#fff6b3' : '#d8dce8';
        ctx.fillText(
          `${sel ? '▶ ' : '   '}${e.name} ${tag}   HP: ${e.hp} / ${e.maxHp}`,
          30,
          430 + i * 25
        );
      });
    } else {
      drawWindow(ctx, 14, 376, 560, 154, 'blue');
      ctx.font = '15px "Microsoft YaHei", sans-serif';
      const wrapped: { text: string; bright: boolean }[] = [];
      this.logs.forEach((line, i) => {
        const bright = i === this.logs.length - 1;
        for (const ln of wrapLinesPx(ctx, line, 524)) {
          wrapped.push({ text: ln, bright });
        }
      });
      wrapped.slice(-4).forEach((row, idx) => {
        ctx.fillStyle = row.bright ? '#fff5c2' : '#aeb8cc';
        ctx.fillText(row.text, 30, 408 + idx * 27);
      });
    }
  }
}
