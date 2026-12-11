// Full Metal Max Core Framework UI Panels (960x540):
// - Tactical Menu: Squad & Tank Driver Assignment / Multi-Tank Customization / Bounties / 3-Slot Save & Load
// - Garage: Refill All Fleet / Tank Shop / Special Shells Counter / Human Gear
// - Chassis Mod Shop (底盘开穴与守备弹仓强化屋)
// - Rental Tank Agency (出租战车行)
// - Quantum Teleport & Tank Fax Gate (时空传真传送站)

import { sound } from '../audio/synth.ts';
import {
  HUMAN_EQUIPS,
  SHOP_HUMAN_EQUIPS,
  SHOP_TANK_PARTS,
  SPECIAL_SHELL_CATALOG,
  SYNTHESIS_RECIPES,
  TANK_PART_TEMPLATES,
  makeTankPart,
} from '../data/catalog.ts';
import { exportSaveJson, listSaveSlots, loadFromSlot, saveToSlot } from '../engine/saveManager.ts';
import { drawBattlePartyMember, drawEnemySprite, drawTankSideView } from '../gfx/sprites.ts';
import {
  addItem,
  buySpecialShell,
  cycleMemberTankAssignment,
  describeHole,
  describeSlot,
  equipHumanGearFromBag,
  equipTankPart,
  getActiveParty,
  getHumanAtk,
  getHumanDef,
  getHumanDrive,
  getHumanSpeed,
  getSpecialShellTotal,
  getTankById,
  getTankCurrentWeight,
  getTankDefense,
  getTankDryWeight,
  getTankMaxLoad,
  getTankMaxSp,
  getUnlockedTanks,
  modifyTankHole,
  toggleMount,
  unequipHumanRelic,
  unequipTankSlot,
  unlockAndAssignTank,
} from '../state/gameState.ts';
import type { GameState, MapId, MountHoleType, PartyMember, SpecialShellId, TankPaintId, TankState } from '../types.ts';
import { MAPS } from '../world/maps.ts';
import { drawGauge, drawWindow, fitTextPx, wrapLinesPx } from './uiDraw.ts';

export type ActivePanel =
  | 'none'
  | 'menu'
  | 'hunter_office'
  | 'garage'
  | 'chassis_mod'
  | 'rental_tank'
  | 'teleport_gate'
  | 'save_load';

export interface PanelCallbacks {
  onReplaceState: (newState: GameState) => void;
  onTriggerDetector: () => void;
  onWarpToTown: (townId: MapId) => void;
}

export class PanelController {
  public active: ActivePanel = 'none';
  private tabIdx = 0;
  private cursor = 0;
  private selectedTankIdx = 0;
  private selectedMemberIdx = 0;
  private selectedBountyIdx = 0;
  private notice = '';

  public open(panel: ActivePanel, defaultNotice = ''): void {
    this.active = panel;
    this.tabIdx = 0;
    this.cursor = 0;
    this.selectedTankIdx = 0;
    this.notice = defaultNotice;
    sound.sfx('confirm');
  }

  public close(): void {
    this.active = 'none';
    sound.sfx('cancel');
  }

  private getSelectedTank(state: GameState): TankState | undefined {
    const unlocked = getUnlockedTanks(state);
    if (unlocked.length === 0) return undefined;
    this.selectedTankIdx = ((this.selectedTankIdx % unlocked.length) + unlocked.length) % unlocked.length;
    return unlocked[this.selectedTankIdx];
  }

  private getSelectedMember(state: GameState): PartyMember {
    const active = getActiveParty(state);
    this.selectedMemberIdx = ((this.selectedMemberIdx % active.length) + active.length) % active.length;
    return active[this.selectedMemberIdx] ?? state.party[0];
  }

  public handlePointer(cx: number, cy: number): boolean {
    if (this.active === 'menu' && cy >= 38 && cy <= 78) {
      const bounds = [
        [44, 180],
        [180, 336],
        [336, 492],
        [492, 600],
        [600, 706],
      ];
      for (let i = 0; i < bounds.length; i++) {
        if (cx >= bounds[i][0] && cx < bounds[i][1]) {
          if (this.tabIdx !== i) {
            this.tabIdx = i;
            this.cursor = 0;
            this.notice = '';
            sound.sfx('cursor');
          }
          return true;
        }
      }
    } else if (this.active === 'garage' && cy >= 38 && cy <= 78) {
      const bounds = [
        [44, 184],
        [184, 326],
        [326, 466],
        [466, 616],
        [616, 760],
      ];
      for (let i = 0; i < bounds.length; i++) {
        if (cx >= bounds[i][0] && cx < bounds[i][1]) {
          if (this.tabIdx !== i) {
            this.tabIdx = i;
            this.cursor = 0;
            this.notice = '';
            sound.sfx('cursor');
          }
          return true;
        }
      }
    }
    return false;
  }

  public handleKey(code: string, state: GameState, mapAllowsTank: boolean, cbs: PanelCallbacks): void {
    if (code === 'KeyX' || code === 'KeyK' || code === 'Escape') {
      this.close();
      return;
    }

    // Q / E switches selected member/tank/bounty when multiple exist; otherwise switches menu tabs cleanly!
    if (code === 'KeyQ' || code === 'KeyE') {
      if ((this.active === 'menu' && this.tabIdx === 3) || this.active === 'hunter_office') {
        const len = Math.max(1, state.bounties.length);
        this.selectedBountyIdx = (this.selectedBountyIdx + (code === 'KeyE' ? 1 : len - 1)) % len;
        sound.sfx('cursor');
        this.notice = `已切换悬赏档案：【${state.bounties[this.selectedBountyIdx]?.name ?? ''}】`;
        return;
      }
      if (this.active === 'menu' && this.tabIdx === 1) {
        const active = getActiveParty(state);
        if (active.length > 1) {
          this.selectedMemberIdx = (this.selectedMemberIdx + (code === 'KeyE' ? 1 : active.length - 1)) % active.length;
          this.cursor = 0;
          sound.sfx('cursor');
          this.notice = `已切换整备成员：【${active[this.selectedMemberIdx].name}】`;
          return;
        }
      }
      if (this.active === 'menu' && (this.tabIdx === 0 || this.tabIdx === 1 || this.tabIdx === 4 || (this.tabIdx === 2 && getUnlockedTanks(state).length <= 1))) {
        this.tabIdx = (this.tabIdx + (code === 'KeyE' ? 1 : 4)) % 5;
        this.cursor = 0;
        this.notice = '';
        sound.sfx('cursor');
        return;
      }
      const unlocked = getUnlockedTanks(state);
      if (unlocked.length > 1) {
        this.selectedTankIdx = (this.selectedTankIdx + (code === 'KeyE' ? 1 : unlocked.length - 1)) % unlocked.length;
        sound.sfx('cursor');
        this.notice = `已切换操作载具：【${unlocked[this.selectedTankIdx].name}】`;
      }
      return;
    }

    switch (this.active) {
      case 'menu':
        this.handleMenuKey(code, state, mapAllowsTank, cbs);
        break;
      case 'hunter_office':
        this.handleHunterKey(code, state);
        break;
      case 'garage':
        this.handleGarageKey(code, state);
        break;
      case 'chassis_mod':
        this.handleChassisModKey(code, state);
        break;
      case 'rental_tank':
        this.handleRentalKey(code, state);
        break;
      case 'teleport_gate':
        this.handleTeleportKey(code, state, cbs);
        break;
      case 'save_load':
        this.handleSaveLoadKey(code, state, cbs);
        break;
    }
  }

  private handleMenuKey(code: string, state: GameState, mapAllowsTank: boolean, cbs: PanelCallbacks): void {
    if (code === 'ArrowLeft' || code === 'KeyA') {
      this.tabIdx = (this.tabIdx + 4) % 5;
      this.cursor = 0;
      this.notice = '';
      sound.sfx('cursor');
      return;
    }
    if (code === 'ArrowRight' || code === 'KeyD') {
      this.tabIdx = (this.tabIdx + 1) % 5;
      this.cursor = 0;
      this.notice = '';
      sound.sfx('cursor');
      return;
    }

    if (this.tabIdx === 0) {
      // Rows: 0..humans-1 = Cycle Tank Assignment, next = Toggle Mount, next = Metal Detector, rest = Field Consumables
      const humans = getActiveParty(state).filter((m) => !m.isDog);
      const usable = state.items.filter(
        (i) =>
          i.count > 0 &&
          !i.reusable &&
          (i.kind === 'heal_human' || i.kind === 'heal_party' || i.kind === 'repair_tank' || i.kind === 'ammo_pack')
      );
      const totalRows = humans.length + 2 + usable.length;
      if (this.cursor >= totalRows) this.cursor = Math.max(0, totalRows - 1);

      if (code === 'ArrowUp' || code === 'KeyW') {
        this.cursor = (this.cursor - 1 + totalRows) % totalRows;
        sound.sfx('cursor');
      } else if (code === 'ArrowDown' || code === 'KeyS') {
        this.cursor = (this.cursor + 1) % totalRows;
        sound.sfx('cursor');
      } else if (code === 'KeyZ' || code === 'KeyJ' || code === 'Enter') {
        if (this.cursor < humans.length) {
          this.notice = cycleMemberTankAssignment(state, humans[this.cursor].id);
          sound.sfx('mount');
        } else if (this.cursor === humans.length) {
          const res = toggleMount(state, mapAllowsTank);
          sound.sfx(res.ok ? 'mount' : 'cancel');
          this.notice = res.msg;
        } else if (this.cursor === humans.length + 1) {
          this.close();
          cbs.onTriggerDetector();
        } else {
          const it = usable[this.cursor - humans.length - 2];
          if (!it) return;
          if (it.kind === 'heal_human') {
            const target = getActiveParty(state)
              .filter((m) => m.hp > 0 && m.hp < m.maxHp)
              .sort((a, b) => a.hp / a.maxHp - b.hp / b.maxHp)[0];
            if (!target) {
              this.notice = '全员生命值已满，无需注射。';
              sound.sfx('cancel');
              return;
            }
            it.count--;
            const gain = Math.min(target.maxHp - target.hp, it.power);
            target.hp += gain;
            sound.sfx('heal');
            this.notice = `${target.name}使用了【${it.name}】，HP +${gain} (${target.hp}/${target.maxHp})！`;
          } else if (it.kind === 'heal_party') {
            const injured = getActiveParty(state).filter((m) => m.hp > 0 && m.hp < m.maxHp);
            if (injured.length === 0) {
              this.notice = '全员生命值已满，无需使用急救包。';
              sound.sfx('cancel');
              return;
            }
            it.count--;
            for (const m of injured) {
              m.hp = Math.min(m.maxHp, m.hp + it.power);
            }
            sound.sfx('heal');
            this.notice = `全队使用了【${it.name}】，${injured.length} 名伤员各恢复最多 ${it.power} HP！`;
          } else if (it.kind === 'repair_tank') {
            const tank = this.getSelectedTank(state);
            if (!tank) {
              this.notice = '尚未获得灵异载具！';
              sound.sfx('cancel');
              return;
            }
            const maxSp = getTankMaxSp(tank);
            if (tank.sp >= maxSp) {
              this.notice = `【${tank.name}】黄金隔绝度已满 (${maxSp}/${maxSp})。`;
              sound.sfx('cancel');
              return;
            }
            it.count--;
            tank.sp = Math.min(maxSp, tank.sp + it.power);
            sound.sfx('heal');
            this.notice = `已修补【${tank.name}】黄金隔绝层至 ${tank.sp}/${maxSp} SP！`;
          } else if (it.kind === 'ammo_pack') {
            const unlocked = getUnlockedTanks(state);
            if (unlocked.length === 0) {
              this.notice = '尚未获得灵异载具！';
              sound.sfx('cancel');
              return;
            }
            it.count--;
            for (const t of unlocked) {
              if (t.mainGun) t.mainGun.ammo = Math.min(t.mainGun.maxAmmo, t.mainGun.ammo + 8);
              if (t.se) t.se.ammo = Math.min(t.se.maxAmmo, t.se.ammo + 4);
            }
            sound.sfx('heal');
            this.notice = '已补充全队载具主武装与灵异阵列装填次数！';
          }
          if (it.count <= 0 && this.cursor > humans.length + 1) {
            this.cursor = Math.max(humans.length + 1, this.cursor - 1);
          }
        }
      }
    } else if (this.tabIdx === 1) {
      // Tab 1: Human & Hound 3-Slot Supernatural Gear & Cursed Relics!
      const m = this.getSelectedMember(state);
      const total = 1 + state.humanGearBag.length;
      if (code === 'ArrowUp' || code === 'KeyW') {
        this.cursor = (this.cursor - 1 + total) % total;
        sound.sfx('cursor');
      } else if (code === 'ArrowDown' || code === 'KeyS') {
        this.cursor = (this.cursor + 1) % total;
        sound.sfx('cursor');
      } else if (code === 'KeyZ' || code === 'KeyJ' || code === 'Enter') {
        if (this.cursor === 0) {
          const res = unequipHumanRelic(state, m.id);
          sound.sfx(res.ok ? 'confirm' : 'cancel');
          this.notice = res.msg;
        } else {
          const res = equipHumanGearFromBag(state, m.id, this.cursor - 1);
          sound.sfx(res.ok ? 'heal' : 'cancel');
          this.notice = res.msg;
          this.cursor = Math.min(this.cursor, state.humanGearBag.length);
        }
      }
    } else if (this.tabIdx === 2) {
      const tank = this.getSelectedTank(state);
      if (!tank) return;
      const total = 3 + tank.storage.length;
      if (code === 'ArrowUp' || code === 'KeyW') {
        this.cursor = (this.cursor - 1 + total) % total;
        sound.sfx('cursor');
      } else if (code === 'ArrowDown' || code === 'KeyS') {
        this.cursor = (this.cursor + 1) % total;
        sound.sfx('cursor');
      } else if (code === 'KeyZ' || code === 'KeyJ' || code === 'Enter') {
        if (this.cursor < 3) {
          const slots: ('mainGun' | 'subGun' | 'se')[] = ['mainGun', 'subGun', 'se'];
          const res = unequipTankSlot(tank, slots[this.cursor]);
          sound.sfx(res.ok ? 'confirm' : 'cancel');
          this.notice = res.msg;
        } else {
          const part = tank.storage[this.cursor - 3];
          if (part) {
            const res = equipTankPart(tank, part.uid);
            sound.sfx(res.ok ? 'mount' : 'cancel');
            this.notice = res.msg;
            this.cursor = Math.min(this.cursor, 2 + tank.storage.length);
          }
        }
      }
    } else if (this.tabIdx === 3) {
      const len = Math.max(1, state.bounties.length);
      if (code === 'ArrowUp' || code === 'KeyW') {
        this.selectedBountyIdx = (this.selectedBountyIdx + len - 1) % len;
        sound.sfx('cursor');
      } else if (code === 'ArrowDown' || code === 'KeyS') {
        this.selectedBountyIdx = (this.selectedBountyIdx + 1) % len;
        sound.sfx('cursor');
      }
    } else if (this.tabIdx === 4) {
      this.handleSaveLoadKey(code, state, cbs);
    }
  }

  private handleSaveLoadKey(code: string, state: GameState, cbs: PanelCallbacks): void {
    // 7 options: Save 1..3, Load 1..3, Export JSON
    const total = 7;
    if (code === 'ArrowUp' || code === 'KeyW') {
      this.cursor = (this.cursor - 1 + total) % total;
      sound.sfx('cursor');
    } else if (code === 'ArrowDown' || code === 'KeyS') {
      this.cursor = (this.cursor + 1) % total;
      sound.sfx('cursor');
    } else if (code === 'KeyZ' || code === 'KeyJ' || code === 'Enter') {
      if (this.cursor < 3) {
        const slot = this.cursor + 1;
        const res = saveToSlot(slot, state);
        sound.sfx(res.ok ? 'heal' : 'cancel');
        this.notice = res.msg;
      } else if (this.cursor < 6) {
        const slot = this.cursor - 2;
        const loaded = loadFromSlot(slot);
        if (!loaded) {
          sound.sfx('cancel');
          this.notice = `存档槽 #${slot} 为空！`;
          return;
        }
        sound.sfx('warp');
        cbs.onReplaceState(loaded);
        this.close();
      } else {
        exportSaveJson(state);
        sound.sfx('confirm');
        this.notice = '已导出 JSON 备份存档文件至浏览器下载目录！';
      }
    }
  }

  private handleHunterKey(code: string, state: GameState): void {
    const len = Math.max(1, state.bounties.length);
    if (code === 'ArrowLeft' || code === 'KeyA') {
      this.selectedBountyIdx = (this.selectedBountyIdx + len - 1) % len;
      sound.sfx('cursor');
      return;
    }
    if (code === 'ArrowRight' || code === 'KeyD') {
      this.selectedBountyIdx = (this.selectedBountyIdx + 1) % len;
      sound.sfx('cursor');
      return;
    }
    if (code === 'ArrowUp' || code === 'KeyW') {
      this.cursor = (this.cursor + 2) % 3;
      sound.sfx('cursor');
    } else if (code === 'ArrowDown' || code === 'KeyS') {
      this.cursor = (this.cursor + 1) % 3;
      sound.sfx('cursor');
    } else if (code === 'KeyZ' || code === 'KeyJ' || code === 'Enter') {
      if (this.cursor === 0) {
        const claimable = state.bounties.filter((x) => x.defeated && !x.claimed);
        if (claimable.length > 0) {
          let totalGold = 0;
          const names: string[] = [];
          for (const cb of claimable) {
            cb.claimed = true;
            totalGold += cb.reward;
            names.push(cb.name);
          }
          state.gold += totalGold;
          state.spiritEssence += claimable.length * 6;
          sound.sfx('heal');
          this.notice = `★ 总部核验通过！结算【${names.join('、')}】关押赏金 +${totalGold} G（附赠灵异媒介 +${claimable.length * 6}）！`;
        } else {
          const curB = state.bounties[this.selectedBountyIdx] ?? state.bounties[0];
          if (curB?.claimed) {
            sound.sfx('confirm');
            this.notice = `【${curB.name}】赏金已结清！按 ←/→ 或 Q/E 可翻阅其余通缉档案。`;
          } else {
            sound.sfx('cancel');
            this.notice = `尚未关押【${curB.name}】。线索：${curB.locationHint}`;
          }
        }
      } else if (this.cursor === 1) {
        sound.sfx('confirm');
        this.notice = '刘小雨：“第1幕先去东南【大昌七中(34,24)】取黄金战车，再去城东【福仁商场(36,16)】救王珊珊、收容换头鬼主！”';
      } else {
        sound.sfx('confirm');
        this.notice = '刘小雨：“第2幕去【黄岗村】开鬼棺救出失踪刑警冯全（脱困后回总部休养）；第3幕攻入【小强俱乐部】收服刺青鬼张韩；第4幕闯【民国古宅】！”';
      }
    }
  }

  private handleGarageKey(code: string, state: GameState): void {
    if (code === 'ArrowLeft' || code === 'KeyA') {
      this.tabIdx = (this.tabIdx + 4) % 5;
      this.cursor = 0;
      sound.sfx('cursor');
      return;
    }
    if (code === 'ArrowRight' || code === 'KeyD') {
      this.tabIdx = (this.tabIdx + 1) % 5;
      this.cursor = 0;
      sound.sfx('cursor');
      return;
    }

    const tank = this.getSelectedTank(state);

    if (this.tabIdx === 0) {
      if (code === 'ArrowUp' || code === 'KeyW' || code === 'ArrowDown' || code === 'KeyS') {
        this.cursor = 1 - this.cursor;
        sound.sfx('cursor');
      } else if (code === 'KeyZ' || code === 'KeyJ' || code === 'Enter') {
        const unlocked = getUnlockedTanks(state);
        if (unlocked.length === 0) {
          sound.sfx('cancel');
          this.notice = '尚未接管载具！可去大昌七中回收黄金战车、市郊按M键发掘灵异公交，或去黄岗村契约鬼出租车！';
          return;
        }
        if (this.cursor === 0) {
          let cost = 0;
          for (const t of unlocked) {
            cost += Math.ceil(Math.max(0, getTankMaxSp(t) - t.sp) / 10);
            if (t.mainGun) cost += (t.mainGun.maxAmmo - t.mainGun.ammo) * 3;
            if (t.se) cost += (t.se.maxAmmo - t.se.ammo) * 5;
          }
          if (cost === 0) {
            sound.sfx('confirm');
            this.notice = '全战车编队的装甲片与弹药均已是满载状态！';
            return;
          }
          if (state.gold < cost) {
            sound.sfx('cancel');
            this.notice = `金币不足！全编队补满需要 ${cost} G。`;
            return;
          }
          state.gold -= cost;
          for (const t of unlocked) {
            t.sp = getTankMaxSp(t);
            if (t.mainGun) t.mainGun.ammo = t.mainGun.maxAmmo;
            if (t.se) t.se.ammo = t.se.maxAmmo;
          }
          sound.sfx('heal');
          this.notice = `花费 ${cost} G 为全编队 ${unlocked.length} 台战车补满了装甲片与炮弹！`;
        } else {
          for (const t of unlocked) {
            t.mapId = state.mapId;
            t.x = 12;
            t.y = 6;
          }
          state.fleetMounted = false;
          sound.sfx('mount');
          this.notice = '已将全部战车免费牵引停放到工坊门外道路上！';
        }
      }
    } else if (this.tabIdx === 1) {
      const list = SHOP_TANK_PARTS;
      if (code === 'ArrowUp' || code === 'KeyW') {
        this.cursor = (this.cursor - 1 + list.length) % list.length;
        sound.sfx('cursor');
      } else if (code === 'ArrowDown' || code === 'KeyS') {
        this.cursor = (this.cursor + 1) % list.length;
        sound.sfx('cursor');
      } else if (code === 'KeyZ' || code === 'KeyJ' || code === 'Enter') {
        if (!tank) {
          sound.sfx('cancel');
          this.notice = '尚未获得战车！';
          return;
        }
        const tpl = TANK_PART_TEMPLATES[list[this.cursor]];
        if (state.gold < tpl.price) {
          sound.sfx('cancel');
          this.notice = `资金不足！需要 ${tpl.price} G。`;
          return;
        }
        state.gold -= tpl.price;
        const created = makeTankPart(tpl.id);
        tank.storage.push(created);
        const eq = equipTankPart(tank, created.uid);
        if (eq.ok) {
          tank.sp = getTankMaxSp(tank);
          sound.sfx('mount');
          this.notice = `已为【${tank.name}】购入并安装【${tpl.name}】！`;
        } else {
          sound.sfx('confirm');
          this.notice = `已购入【${tpl.name}】存入【${tank.name}】货仓（${eq.msg}）`;
        }
      }
    } else if (this.tabIdx === 2) {
      // Special Shells Counter!
      const shellKeys = Object.keys(SPECIAL_SHELL_CATALOG) as SpecialShellId[];
      if (code === 'ArrowUp' || code === 'KeyW') {
        this.cursor = (this.cursor - 1 + shellKeys.length) % shellKeys.length;
        sound.sfx('cursor');
      } else if (code === 'ArrowDown' || code === 'KeyS') {
        this.cursor = (this.cursor + 1) % shellKeys.length;
        sound.sfx('cursor');
      } else if (code === 'KeyZ' || code === 'KeyJ' || code === 'Enter') {
        if (!tank) {
          sound.sfx('cancel');
          this.notice = '尚未获得战车！';
          return;
        }
        const sh = SPECIAL_SHELL_CATALOG[shellKeys[this.cursor]];
        const res = buySpecialShell(tank, sh.id, sh.price, state);
        sound.sfx(res.ok ? 'confirm' : 'cancel');
        this.notice = `【${tank.name}】${sh.name}：${res.msg}`;
      }
    } else if (this.tabIdx === 3) {
      const shopItemIds = [
        'med_pack',
        'ghost_blood_ampoule',
        'white_candle',
        'gold_seal_bag',
        'at_grenade',
        'sp_plate',
        'ammo_crate',
      ];
      const total = SHOP_HUMAN_EQUIPS.length + shopItemIds.length;
      if (code === 'ArrowUp' || code === 'KeyW') {
        this.cursor = (this.cursor - 1 + total) % total;
        sound.sfx('cursor');
      } else if (code === 'ArrowDown' || code === 'KeyS') {
        this.cursor = (this.cursor + 1) % total;
        sound.sfx('cursor');
      } else if (code === 'KeyZ' || code === 'KeyJ' || code === 'Enter') {
        if (this.cursor < SHOP_HUMAN_EQUIPS.length) {
          const eq = HUMAN_EQUIPS[SHOP_HUMAN_EQUIPS[this.cursor]];
          if (state.gold < eq.price) {
            sound.sfx('cancel');
            this.notice = `配额不足！需要 ${eq.price} G。`;
            return;
          }
          state.gold -= eq.price;
          const target = getActiveParty(state).find((m) =>
            eq.allowedClasses ? eq.allowedClasses.includes(m.classId) : (!m.isDog || eq.slot === 'relic')
          );
          if (target) {
            if (eq.slot === 'weapon') {
              state.humanGearBag.push(target.weapon);
              target.weapon = eq;
            } else if (eq.slot === 'armor') {
              state.humanGearBag.push(target.armor);
              target.armor = eq;
            } else {
              if (target.relic) state.humanGearBag.push(target.relic);
              target.relic = eq;
            }
            sound.sfx('heal');
            this.notice = `已为【${target.name}】装备【${eq.name}】（替换下的旧装备已收回武具箱）！`;
          } else {
            state.humanGearBag.push(eq);
            sound.sfx('confirm');
            this.notice = `已购入【${eq.name}】并存入随身灵异武具箱！`;
          }
        } else {
          const itemId = shopItemIds[this.cursor - SHOP_HUMAN_EQUIPS.length];
          const item = state.items.find((i) => i.id === itemId)!;
          if (state.gold < item.price) {
            sound.sfx('cancel');
            this.notice = `配额不足！需要 ${item.price} G。`;
            return;
          }
          state.gold -= item.price;
          addItem(state, itemId, 1);
          sound.sfx('confirm');
          this.notice = `购买了【${item.name}】x1（当前持有 ${item.count}）！`;
        }
      }
    } else {
      // Tab 4: Ghost-Candle & Cursed Relic Synthesis Bench!
      const total = SYNTHESIS_RECIPES.length;
      if (code === 'ArrowUp' || code === 'KeyW') {
        this.cursor = (this.cursor - 1 + total) % total;
        sound.sfx('cursor');
      } else if (code === 'ArrowDown' || code === 'KeyS') {
        this.cursor = (this.cursor + 1) % total;
        sound.sfx('cursor');
      } else if (code === 'KeyZ' || code === 'KeyJ' || code === 'Enter') {
        const rec = SYNTHESIS_RECIPES[this.cursor];
        if (state.spiritEssence < rec.essenceCost || state.gold < rec.goldCost) {
          sound.sfx('cancel');
          this.notice = `材料不足！需【灵异媒介 ${rec.essenceCost}】+【配额 ${rec.goldCost} G】（当前媒介:${state.spiritEssence}，击败厉鬼可获取）`;
          return;
        }
        if (rec.kind === 'shells') {
          if (!tank) {
            sound.sfx('cancel');
            this.notice = '请先接管至少一台载具后再炼制车载特殊炮弹！';
            return;
          }
          const space = tank.maxSpecialShells - getSpecialShellTotal(tank);
          if (space <= 0) {
            sound.sfx('cancel');
            this.notice = `【${tank.name}】特殊弹仓已满！可去黄岗村扩容弹仓。`;
            return;
          }
          state.spiritEssence -= rec.essenceCost;
          state.gold -= rec.goldCost;
          const addSmoke = Math.min(3, space);
          const addAp = Math.min(2, Math.max(0, space - addSmoke));
          tank.specialShells.smoke_shell = (tank.specialShells.smoke_shell ?? 0) + addSmoke;
          tank.specialShells.ap_shell = (tank.specialShells.ap_shell ?? 0) + addAp;
          sound.sfx('heal');
          this.notice = `★ 鬼烛炼制完成！已装入【${tank.name}】：白鬼烛弹+${addSmoke}、棺材钉弹+${addAp}！`;
        } else if (rec.equipId) {
          const eq = HUMAN_EQUIPS[rec.equipId];
          state.spiritEssence -= rec.essenceCost;
          state.gold -= rec.goldCost;
          state.humanGearBag.push(eq);
          sound.sfx('heal');
          this.notice = `★ 灵异合成成功！【${eq.name}】已收入随身武具箱（按 X -> 2.驭鬼武具 即可穿戴）！`;
        }
      }
    }
  }

  private handleChassisModKey(code: string, state: GameState): void {
    const tank = this.getSelectedTank(state);
    if (!tank) return;
    // 7 modification options: Hole 1..3, Def Upgrade, Shell Cap Upgrade, Paint Coating, Custom Callsign
    const total = 7;
    if (code === 'ArrowUp' || code === 'KeyW') {
      this.cursor = (this.cursor - 1 + total) % total;
      sound.sfx('cursor');
    } else if (code === 'ArrowDown' || code === 'KeyS') {
      this.cursor = (this.cursor + 1) % total;
      sound.sfx('cursor');
    } else if (code === 'KeyZ' || code === 'KeyJ' || code === 'Enter') {
      if (this.cursor < 3) {
        if (state.gold < 220) {
          sound.sfx('cancel');
          this.notice = '开穴改造手工费需要 220 G！';
          return;
        }
        const hIdx = this.cursor as 0 | 1 | 2;
        const cycleMap: Record<number, MountHoleType[]> = {
          0: ['mainGun', 'sealed'],
          1: ['subGun', 'se', 'sealed'],
          2: ['se', 'subGun', 'sealed'],
        };
        const list = cycleMap[hIdx];
        const next = list[(list.indexOf(tank.holes[hIdx]) + 1) % list.length];
        const res = modifyTankHole(tank, hIdx, next);
        if (res.ok) state.gold -= 220;
        sound.sfx(res.ok ? 'mount' : 'cancel');
        this.notice = res.msg;
      } else if (this.cursor === 3) {
        if (tank.isRental) {
          sound.sfx('cancel');
          this.notice = '出租战车无法焊接永久守备装甲！';
          return;
        }
        if (tank.defUpgradeLv >= 5) {
          sound.sfx('cancel');
          this.notice = '底盘守备力强化已达最高等级 (Lv.5)！';
          return;
        }
        if (state.gold < 300) {
          sound.sfx('cancel');
          this.notice = '资金不足！底盘守备强化需要 300 G。';
          return;
        }
        state.gold -= 300;
        tank.defUpgradeLv++;
        const maxSp = getTankMaxSp(tank);
        if (tank.sp > maxSp) tank.sp = maxSp;
        sound.sfx('heal');
        this.notice = `【${tank.name}】底盘守备升至 Lv.${tank.defUpgradeLv}（防御+12，自重+0.35t）！`;
      } else if (this.cursor === 4) {
        if (tank.shellCapUpgradeLv >= 3) {
          sound.sfx('cancel');
          this.notice = '特殊炮弹仓已扩容至上限！';
          return;
        }
        if (state.gold < 260) {
          sound.sfx('cancel');
          this.notice = '配额不足！弹仓扩容需要 260 G。';
          return;
        }
        state.gold -= 260;
        tank.shellCapUpgradeLv++;
        tank.maxSpecialShells += 6;
        sound.sfx('heal');
        this.notice = `【${tank.name}】特殊弹仓扩容成功！上限提升至 ${tank.maxSpecialShells} 发！`;
      } else if (this.cursor === 5) {
        if (state.gold < 120) {
          sound.sfx('cancel');
          this.notice = '配额不足！喷涂灵异隔绝涂装需要 120 G。';
          return;
        }
        const paints: TankPaintId[] = ['default', 'crimson_eye', 'abyss_cyan', 'obsidian_gold', 'pale_bone'];
        const paintLabels: Record<TankPaintId, string> = {
          default: '原厂24K纯金漆',
          crimson_eye: '五层鬼眼·猩红涂装',
          abyss_cyan: '冥府阴霾·青黑涂装',
          obsidian_gold: '暗夜特勤·黑金涂装',
          pale_bone: '白鬼烛·惨白骨灰漆',
        };
        const cur = tank.paintId ?? 'default';
        const next = paints[(paints.indexOf(cur) + 1) % paints.length];
        state.gold -= 120;
        tank.paintId = next;
        sound.sfx('mount');
        this.notice = `★ 喷漆完成！【${tank.name}】已换装【${paintLabels[next]}】！`;
      } else {
        const callsigns: Record<string, string[]> = {
          azure_wolf: ['黄金特勤战车', '鬼眼一号·镇魂金甲', '大昌铁壁·黄金狮王', '五秒计划·先驱号'],
          sand_bison: ['灵异公交·4444', '4444·幽冥摆渡车', '黄泉停靠·鬼公交', '无人生还·死城专列'],
          red_wasp: ['契约·鬼出租车', '引路香·猩红鬼出租', '午夜计价·买命车', '恶鬼刺青·夜行号'],
        };
        const pool = callsigns[tank.visualId] ?? callsigns.azure_wolf;
        const idx = pool.indexOf(tank.name);
        tank.name = pool[(idx + 1) % pool.length];
        sound.sfx('confirm');
        this.notice = `★ 载具战术呼号已更改为：【${tank.name}】（也可在 F2 面板输入任意自定义车名）！`;
      }
    }
  }

  private handleRentalKey(code: string, state: GameState): void {
    if (code === 'ArrowUp' || code === 'KeyW' || code === 'ArrowDown' || code === 'KeyS') {
      this.cursor = 1 - this.cursor;
      sound.sfx('cursor');
    } else if (code === 'KeyZ' || code === 'KeyJ' || code === 'Enter') {
      const wasp = state.tanks.find((t) => t.id === 'red_wasp')!;
      if (this.cursor === 0) {
        if (wasp.unlocked) {
          sound.sfx('cancel');
          this.notice = '【契约·鬼出租车】已经在你的车队中服役啦！';
          return;
        }
        unlockAndAssignTank(state, 'red_wasp', true);
        sound.sfx('mount');
        this.notice = '★ 成功点燃引路香契约【鬼出租车】（免押金，战斗配额自动抽取10%香火分成）！';
      } else {
        if (!wasp.unlocked) {
          sound.sfx('cancel');
          this.notice = '当前没有契约中的鬼出租车。';
          return;
        }
        wasp.unlocked = false;
        for (const m of state.party) {
          if (m.assignedTankId === 'red_wasp') m.assignedTankId = null;
        }
        if (getUnlockedTanks(state).length === 0) state.fleetMounted = false;
        sound.sfx('confirm');
        this.notice = '已熄灭引路香送走【契约·鬼出租车】，停止抽取分成。';
      }
    }
  }

  private handleTeleportKey(code: string, state: GameState, cbs: PanelCallbacks): void {
    const towns: MapId[] = ['rust_anchor', 'iron_anvil'];
    if (code === 'ArrowUp' || code === 'KeyW' || code === 'ArrowDown' || code === 'KeyS') {
      this.cursor = 1 - this.cursor;
      sound.sfx('cursor');
    } else if (code === 'KeyZ' || code === 'KeyJ' || code === 'Enter') {
      const dest = towns[this.cursor];
      if (dest === state.mapId) {
        sound.sfx('cancel');
        this.notice = '你当前已经在该据点内了！';
        return;
      }
      sound.sfx('warp');
      cbs.onWarpToTown(dest);
      this.close();
    }
  }

  public render(ctx: CanvasRenderingContext2D, state: GameState): void {
    if (this.active === 'none') return;
    ctx.fillStyle = 'rgba(6, 8, 14, 0.72)';
    ctx.fillRect(0, 0, 960, 540);

    switch (this.active) {
      case 'menu':
        this.renderPauseMenu(ctx, state);
        break;
      case 'hunter_office':
        this.renderHunterOffice(ctx, state);
        break;
      case 'garage':
        this.renderGarage(ctx, state);
        break;
      case 'chassis_mod':
        this.renderChassisMod(ctx, state);
        break;
      case 'rental_tank':
        this.renderRental(ctx, state);
        break;
      case 'teleport_gate':
        this.renderTeleport(ctx, state);
        break;
      case 'save_load':
        drawWindow(ctx, 120, 54, 720, 432, 'blue');
        this.renderSaveLoadContent(ctx, 152, 92);
        break;
    }
  }

  private renderPauseMenu(ctx: CanvasRenderingContext2D, state: GameState): void {
    drawWindow(ctx, 36, 30, 888, 480, 'blue');
    ctx.font = 'bold 14px "Microsoft YaHei", sans-serif';
    const tabs = ['1.编队·物资', '2.驭鬼武具', '3.多车改装', '4.悬赏令', '5.存档'];
    const tabXs = [54, 188, 344, 500, 608];
    tabs.forEach((t, i) => {
      if (i === this.tabIdx) {
        ctx.fillStyle = 'rgba(255, 226, 117, 0.14)';
        ctx.fillRect(tabXs[i] - 8, 46, 128, 26);
      }
      ctx.fillStyle = i === this.tabIdx ? '#ffe275' : '#8d9bb5';
      ctx.fillText(i === this.tabIdx ? `【${t}】` : t, tabXs[i], 64);
    });
    ctx.fillStyle = '#5df29b';
    ctx.fillText(`${state.gold}G`, 718, 64);
    ctx.fillStyle = '#ff9cf5';
    ctx.fillText(`媒介:${state.spiritEssence}`, 808, 64);

    if (this.tabIdx === 0) {
      const party = getActiveParty(state);
      const humans = party.filter((m) => !m.isDog);
      let py = 96;
      party.forEach((m) => {
        const hIdx = humans.findIndex((h) => h.id === m.id);
        const sel = hIdx >= 0 && this.cursor === hIdx;
        drawWindow(ctx, 68, py - 14, 430, 84, sel ? 'gold' : 'blue');
        drawBattlePartyMember(ctx, m.id, 78, py - 12, performance.now() / 1000, 'idle', 0.72);
        ctx.font = 'bold 14px "Microsoft YaHei", sans-serif';
        ctx.fillStyle = sel ? '#fff6b3' : '#ffffff';
        const tankName = m.isDog
          ? '死机无头鬼影 · 影子随行'
          : getTankById(state, m.assignedTankId)?.name ?? '徒步随行 (按Z分配战车)';
        ctx.fillText(`${sel ? '▶ ' : ''}${m.name} (${m.roleTitle}) Lv.${m.level}`, 168, py + 8);
        ctx.font = '12px "Microsoft YaHei", sans-serif';
        ctx.fillStyle = '#7ee2ff';
        ctx.fillText(`座驾: 【${tankName}】`, 168, py + 28);
        ctx.fillStyle = '#cfd6e6';
        ctx.fillText(`HP ${m.hp}/${m.maxHp}  攻:${getHumanAtk(m)} 防:${getHumanDef(m)}  [${m.weapon.name}]`, 168, py + 48);
        py += 92;
      });

      // Right Column: Fleet Mount, Metal Detector, and Field Items
      drawWindow(ctx, 514, 82, 378, 376, 'gold');
      ctx.font = 'bold 14px "Microsoft YaHei", sans-serif';
      ctx.fillStyle = '#ffd875';
      ctx.fillText('探索工具与随身物资 (Z执行):', 534, 110);

      ctx.font = '13px "Microsoft YaHei", sans-serif';
      const mountRow = humans.length;
      const detRow = humans.length + 1;
      ctx.fillStyle = this.cursor === mountRow ? '#fff6b3' : '#d2d9e8';
      ctx.fillText(
        `${this.cursor === mountRow ? '▶ ' : '   '}[载具编队乘降(V)] 当前: ${state.fleetMounted ? '乘车行军' : '徒步探索'}`,
        534,
        142
      );
      ctx.fillStyle = this.cursor === detRow ? '#fff6b3' : '#7ee2ff';
      ctx.fillText(
        `${this.cursor === detRow ? '▶ ' : '   '}📡 [启动黄金灵异雷达(M)] 扫描隐藏载具与奇物`,
        534,
        170
      );

      const usable = state.items.filter(
        (i) =>
          i.count > 0 &&
          !i.reusable &&
          (i.kind === 'heal_human' || i.kind === 'heal_party' || i.kind === 'repair_tank' || i.kind === 'ammo_pack')
      );
      usable.forEach((it, idx) => {
        const row = humans.length + 2 + idx;
        const sel = this.cursor === row;
        if (sel) {
          ctx.fillStyle = 'rgba(255, 216, 117, 0.14)';
          ctx.fillRect(528, 190 + idx * 32, 352, 24);
        }
        ctx.fillStyle = sel ? '#fff6b3' : '#d2d9e8';
        ctx.fillText(
          fitTextPx(ctx, `${sel ? '▶ ' : '   '}${it.name} x${it.count} · ${it.desc}`, 346),
          534,
          206 + idx * 32
        );
      });
    } else if (this.tabIdx === 1) {
      // New Tab 1: Human & Hound 3-Slot Supernatural Equipment & Relic Manager!
      const active = getActiveParty(state);
      const m = this.getSelectedMember(state);

      drawWindow(ctx, 56, 84, 366, 372, 'gold');
      ctx.font = 'bold 14px "Microsoft YaHei", sans-serif';
      ctx.fillStyle = '#ffd875';
      ctx.fillText(`整备角色 (${this.selectedMemberIdx + 1}/${active.length} 按Q/E切换): 【${m.name}】`, 74, 110);
      drawBattlePartyMember(ctx, m.id, 78, 126, performance.now() / 1000, 'idle', 0.92);

      ctx.font = '13px "Microsoft YaHei", sans-serif';
      ctx.fillStyle = '#ffffff';
      ctx.fillText(`${m.roleTitle} · Lv.${m.level}`, 206, 146);
      ctx.fillStyle = '#7ee2ff';
      ctx.fillText(`HP: ${m.hp}/${m.maxHp}`, 206, 170);
      ctx.fillText(`攻击: ${getHumanAtk(m)}   防御: ${getHumanDef(m)}`, 206, 192);
      ctx.fillText(`驾驶: ${getHumanDrive(m)}   速度: ${getHumanSpeed(m)}`, 206, 214);

      ctx.font = 'bold 13px "Microsoft YaHei", sans-serif';
      ctx.fillStyle = '#ffe275';
      ctx.fillText('当前穿戴三槽配置：', 74, 266);
      ctx.font = '13px "Microsoft YaHei", sans-serif';
      ctx.fillStyle = '#e8edf7';
      ctx.fillText(`⚔ 武器: ${m.weapon.name} (+${m.weapon.atk}攻)`, 74, 294);
      ctx.fillText(`🛡 防具: ${m.armor.name} (+${m.armor.def}防)`, 74, 322);
      ctx.fillStyle = m.relic ? '#ff9cf5' : '#8fa0bd';
      ctx.fillText(`🕯 遗物: ${m.relic ? m.relic.name : '— 未佩戴禁忌遗物 —'}`, 74, 350);
      if (m.relic) {
        ctx.font = '12px "Microsoft YaHei", sans-serif';
        ctx.fillStyle = '#cfd6e6';
        wrapLinesPx(ctx, m.relic.desc, 326).slice(0, 2).forEach((ln, idx) => {
          ctx.fillText(ln, 74, 378 + idx * 20);
        });
      }

      // Right Window: Shared Supernatural Gear Trunk!
      drawWindow(ctx, 438, 84, 464, 372, 'blue');
      ctx.font = 'bold 14px "Microsoft YaHei", sans-serif';
      ctx.fillStyle = '#ffd875';
      ctx.fillText(`随身灵异武具箱 (库存 ${state.humanGearBag.length} 件 · 按Z穿戴/卸下):`, 456, 110);

      ctx.font = '13px "Microsoft YaHei", sans-serif';
      const unequipSel = this.cursor === 0;
      ctx.fillStyle = unequipSel ? '#fff6b3' : '#9ad8ff';
      ctx.fillText(
        `${unequipSel ? '▶ ' : '   '}[卸下当前佩戴的灵异遗物] ${m.relic ? `(${m.relic.name})` : '(当前为空)'}`,
        456,
        140
      );

      if (state.humanGearBag.length === 0) {
        ctx.fillStyle = '#8b96ad';
        ctx.fillText('   (武具箱暂无闲置装备，可在工坊合成或市郊按M探测鬼眼残珠/替死鬼镜信物)', 456, 176);
      } else {
        const bagStart = Math.max(0, Math.min(this.cursor - 4, state.humanGearBag.length - 7));
        state.humanGearBag.slice(bagStart, bagStart + 7).forEach((g, idx) => {
          const bagIdx = bagStart + idx;
          const rowIdx = bagIdx + 1;
          const sel = this.cursor === rowIdx;
          if (sel) {
            ctx.fillStyle = 'rgba(255, 216, 117, 0.14)';
            ctx.fillRect(450, 154 + idx * 32, 438, 26);
          }
          const slotTag = g.slot === 'weapon' ? '武器' : g.slot === 'armor' ? '防具' : '遗物';
          ctx.fillStyle = sel ? '#fff6b3' : g.slot === 'relic' ? '#f5b8ff' : '#d4dceb';
          ctx.fillText(
            fitTextPx(ctx, `${sel ? '▶ ' : '   '}[${slotTag}] ${g.name} (攻+${g.atk} 防+${g.def})`, 428),
            456,
            172 + idx * 32
          );
        });
        const selGear = this.cursor >= 1 ? state.humanGearBag[this.cursor - 1] : null;
        if (selGear) {
          ctx.fillStyle = '#9ad8ff';
          ctx.font = '12px "Microsoft YaHei", sans-serif';
          ctx.fillText(fitTextPx(ctx, `说明：${selGear.desc}`, 436), 456, 434);
        }
      }
    } else if (this.tabIdx === 2) {
      const tank = this.getSelectedTank(state);
      if (!tank) {
        ctx.font = '16px "Microsoft YaHei", sans-serif';
        ctx.fillStyle = '#cfd6e6';
        ctx.fillText('尚未接管任何灵异载具。可去大昌七中回收黄金战车、市郊按M探测灵异公交，或去黄岗村契约鬼出租！', 96, 250);
      } else {
        const unlocked = getUnlockedTanks(state);
        const dry = getTankDryWeight(tank);
        const maxLoad = getTankMaxLoad(tank);
        const maxSp = getTankMaxSp(tank);
        const curW = getTankCurrentWeight(tank);

        drawWindow(ctx, 562, 88, 330, 224, 'gold');
        ctx.font = 'bold 13px "Microsoft YaHei", sans-serif';
        ctx.fillStyle = '#ffd875';
        ctx.fillText(
          `当前战车 (${this.selectedTankIdx + 1}/${unlocked.length} 按Q/E切换): 【${tank.name}】`,
          576,
          112
        );
        drawTankSideView(ctx, tank, 628, 134, performance.now() / 1000, 0, false, 0.88);
        ctx.fillStyle = '#9ad8ff';
        ctx.fillText(
          `穴位配置: [${tank.holes.map(describeHole).join(' / ')}]`,
          576,
          292
        );

        ctx.font = 'bold 14px "Microsoft YaHei", sans-serif';
        ctx.fillStyle = '#7ad8ff';
        ctx.fillText(`自重: ${dry.toFixed(2)}t / 最大载重: ${maxLoad.toFixed(2)}t   守备力: ${getTankDefense(tank)}`, 72, 108);
        ctx.fillStyle = '#ffe275';
        ctx.fillText(
          `战斗全重: ${curW.toFixed(2)}t   装甲(SP): ${tank.sp}/${maxSp}   特殊弹: ${getSpecialShellTotal(tank)}/${tank.maxSpecialShells}`,
          72,
          132
        );
        drawGauge(ctx, 72, 140, 468, 9, tank.sp, Math.max(1, maxSp), '#3db8e8', '#a8f2ff');

        ctx.font = '13px "Microsoft YaHei", sans-serif';
        ctx.fillStyle = '#d4dceb';
        ctx.fillText(`引擎: ${tank.engine.name} (${maxLoad}t)  |  C装置: ${tank.cUnit.name} (+${tank.cUnit.hitBonus}%命中)`, 72, 172);

        const slots: { label: string; part: typeof tank.mainGun; hole: MountHoleType }[] = [
          { label: '主炮穴', part: tank.mainGun, hole: tank.holes[0] },
          { label: '副炮穴', part: tank.subGun, hole: tank.holes[1] },
          { label: 'S-E穴 ', part: tank.se, hole: tank.holes[2] },
        ];
        slots.forEach((s, i) => {
          const sel = this.cursor === i;
          ctx.fillStyle = sel ? '#fff6b3' : '#cfd6e6';
          const info = s.part
            ? `${s.part.name} (攻:${s.part.atk} 重:${s.part.weight}t) [按Z卸下]`
            : `【空 · 当前底盘开孔:${describeHole(s.hole)}】`;
          ctx.fillText(`${sel ? '▶ ' : '   '}${s.label}: ${info}`, 72, 204 + i * 25);
        });

        ctx.font = 'bold 13px "Microsoft YaHei", sans-serif';
        ctx.fillStyle = '#ffd875';
        ctx.fillText('该车货仓备件 (按 Z 键安装替换):', 72, 294);
        ctx.font = '13px "Microsoft YaHei", sans-serif';
        if (tank.storage.length === 0) {
          ctx.fillStyle = '#8b96ad';
          ctx.fillText('   (货仓暂无备件，可在工坊购买或在荒原用金属探测器挖掘获取)', 72, 320);
        } else {
          tank.storage.slice(0, 5).forEach((p, idx) => {
            const sel = this.cursor === 3 + idx;
            ctx.fillStyle = sel ? '#fff6b3' : '#cfd6e6';
            ctx.fillText(
              `${sel ? '▶ ' : '   '}[${describeSlot(p.slot)}] ${p.name} (重:${p.weight}t · ${p.maxLoad ? `载重:${p.maxLoad}t` : `威力:${p.atk}`})`,
              72,
              320 + idx * 24
            );
          });
        }
      }
    } else if (this.tabIdx === 3) {
      const bIdx = ((this.selectedBountyIdx % state.bounties.length) + state.bounties.length) % state.bounties.length;
      const b = state.bounties[bIdx];
      drawWindow(ctx, 78, 96, 320, 340, 'gold');
      ctx.font = 'bold 22px monospace';
      ctx.fillStyle = '#ff5942';
      ctx.fillText(`WANTED (${bIdx + 1}/${state.bounties.length})`, 144, 130);
      ctx.fillStyle = '#14111a';
      ctx.fillRect(98, 144, 280, 198);
      const spScale = b.spriteId === 'kronos_boss' ? 0.82 : 0.96;
      drawEnemySprite(ctx, b.spriteId, b.spriteId === 'kronos_boss' ? 148 : 182, 162, performance.now() / 1000, false, spScale);
      ctx.font = 'bold 17px "Microsoft YaHei", sans-serif';
      ctx.fillStyle = '#ffe275';
      ctx.fillText(`悬赏金：${b.reward} G  [${'★'.repeat(b.dangerStars)}]`, 118, 374);
      ctx.font = '12px "Microsoft YaHei", sans-serif';
      ctx.fillStyle = '#9ad8ff';
      ctx.fillText('按 ↑/↓ 或 Q/E 翻阅 4 份通缉令', 146, 404);

      ctx.font = 'bold 19px "Microsoft YaHei", sans-serif';
      ctx.fillStyle = '#ff7661';
      ctx.fillText(`通缉令 #0${bIdx + 1}：${b.name}`, 430, 130);
      ctx.font = '14px "Microsoft YaHei", sans-serif';
      ctx.fillStyle = '#ffe275';
      ctx.fillText(`代号：${b.alias}`, 430, 158);
      ctx.fillStyle = '#9ad8ff';
      ctx.fillText(`目击坐标：${b.locationHint}`, 430, 186);
      ctx.fillStyle = '#5df29b';
      ctx.fillText(
        `讨伐状态：${b.claimed ? '★ 已领赏结案' : b.defeated ? '★ 已关押（回联络处找刘小雨领赏！）' : '高危在逃通缉中'}`,
        430,
        214
      );
      ctx.fillStyle = '#dcd6c8';
      wrapLinesPx(ctx, b.desc, 434).forEach((ln, idx) => {
        ctx.fillText(ln, 430, 254 + idx * 25);
      });
    } else {
      this.renderSaveLoadContent(ctx, 84, 102);
    }

    if (this.notice) {
      ctx.font = 'bold 14px "Microsoft YaHei", sans-serif';
      ctx.fillStyle = '#5df29b';
      ctx.fillText(fitTextPx(ctx, this.notice, 820), 72, 488);
    }
  }

  private renderSaveLoadContent(ctx: CanvasRenderingContext2D, x: number, y: number): void {
    const slots = listSaveSlots();
    ctx.font = 'bold 15px "Microsoft YaHei", sans-serif';
    ctx.fillStyle = '#ffd875';
    ctx.fillText('多槽位本地存档与 JSON 备份管理 (上下选择 / Z执行):', x, y);

    ctx.font = '14px "Microsoft YaHei", sans-serif';
    const rows: string[] = [];
    for (const s of slots) {
      const detail = s.exists
        ? `${s.mapName} | Lv.${s.leaderLv} | 战车:${s.tankCount}台 | ${s.gold}G (${s.savedAt})`
        : s.mapName;
      rows.push(`[保存进度 -> 槽位 #${s.slot}]   ${detail}`);
    }
    for (const s of slots) {
      const detail = s.exists ? `读取: ${s.mapName} (${s.savedAt})` : '空白槽位';
      rows.push(`[读取存档 <- 槽位 #${s.slot}]   ${detail}`);
    }
    rows.push('💾 [导出当前存档为 .json 备份文件]（可在 F2 调试台中随时导入恢复）');

    rows.forEach((r, i) => {
      const sel = i === this.cursor;
      if (sel) {
        ctx.fillStyle = 'rgba(255, 216, 117, 0.14)';
        ctx.fillRect(x - 8, y + 18 + i * 44, 770, 34);
      }
      ctx.fillStyle = sel ? '#fff6b3' : '#d4dceb';
      ctx.fillText(`${sel ? '▶ ' : '   '}${r}`, x, y + 40 + i * 44);
    });
  }

  private renderHunterOffice(ctx: CanvasRenderingContext2D, state: GameState): void {
    drawWindow(ctx, 56, 40, 848, 460, 'rust');
    const bIdx = ((this.selectedBountyIdx % state.bounties.length) + state.bounties.length) % state.bounties.length;
    const b = state.bounties[bIdx];
    const unclaimedCount = state.bounties.filter((x) => x.defeated && !x.claimed).length;

    drawWindow(ctx, 82, 66, 316, 396, 'gold');
    ctx.fillStyle = '#ff5238';
    ctx.font = 'bold 21px monospace';
    ctx.fillText(`WANTED (${bIdx + 1}/${state.bounties.length})`, 146, 100);
    ctx.fillStyle = '#16121c';
    ctx.fillRect(100, 112, 280, 198);
    const spScale = b.spriteId === 'kronos_boss' ? 0.82 : 0.96;
    drawEnemySprite(ctx, b.spriteId, b.spriteId === 'kronos_boss' ? 148 : 182, 130, performance.now() / 1000, false, spScale);

    if (b.defeated) {
      ctx.fillStyle = 'rgba(214, 42, 34, 0.88)';
      ctx.fillRect(128, 194, 224, 42);
      ctx.fillStyle = '#fff8e6';
      ctx.font = 'bold 20px "Microsoft YaHei", sans-serif';
      ctx.fillText(b.claimed ? '【 赏金已结清 】' : '【 黄金关押济 】', 156, 222);
    }

    ctx.font = 'bold 15px "Microsoft YaHei", sans-serif';
    ctx.fillStyle = '#ffe275';
    ctx.fillText(fitTextPx(ctx, b.name, 276), 106, 336);
    ctx.fillStyle = '#ffffff';
    ctx.fillText(`REWARD: ${b.reward} G  [${'★'.repeat(b.dangerStars)}]`, 112, 364);
    ctx.font = '12px "Microsoft YaHei", sans-serif';
    ctx.fillStyle = '#9ad8ff';
    ctx.fillText(fitTextPx(ctx, b.locationHint, 276), 106, 392);
    ctx.fillStyle = '#b8c6de';
    ctx.fillText('← / → 或 Q / E 切换查看 4 大通缉首领', 112, 438);

    ctx.font = 'bold 17px "Microsoft YaHei", sans-serif';
    ctx.fillStyle = '#ffd875';
    ctx.fillText('【大昌市 · 国际刑警联络处（接线员：刘小雨）】(X离开)', 428, 90);

    ctx.font = '14px "Microsoft YaHei", sans-serif';
    const opts = [
      unclaimedCount > 0
        ? `★ 一键结算全部已关押悬赏 (${unclaimedCount}份待领赏)！`
        : '核验 B / A / S 级灵异通缉关押档案',
      '打听【第1～2幕：七中、福仁商场与黄岗村】情报',
      '打听【第3～5幕：小强俱乐部、民国古宅与饿死鬼】情报',
    ];
    opts.forEach((op, i) => {
      const sel = i === this.cursor;
      if (sel) {
        ctx.fillStyle = 'rgba(255, 216, 117, 0.14)';
        ctx.fillRect(426, 122 + i * 42, 452, 32);
      }
      ctx.fillStyle = sel ? '#fff6b3' : '#d4dceb';
      ctx.fillText(fitTextPx(ctx, `${sel ? '▶ ' : '   '}${op}`, 444), 434, 143 + i * 42);
    });

    ctx.fillStyle = '#cfd8ea';
    ctx.font = '13px "Microsoft YaHei", sans-serif';
    wrapLinesPx(ctx, `档案说明：${b.desc}`, 442).slice(0, 3).forEach((ln, idx) => {
      ctx.fillText(ln, 434, 268 + idx * 22);
    });

    ctx.fillStyle = '#5df29b';
    ctx.font = 'bold 14px "Microsoft YaHei", sans-serif';
    ctx.fillText(`当前持有配额：${state.gold} G   |   灵异媒介：${state.spiritEssence}`, 434, 354);

    if (this.notice) {
      ctx.fillStyle = '#ffe89c';
      ctx.font = '13px "Microsoft YaHei", sans-serif';
      wrapLinesPx(ctx, this.notice, 442).slice(0, 3).forEach((ln, idx) => {
        ctx.fillText(ln, 434, 392 + idx * 23);
      });
    }
  }

  private renderGarage(ctx: CanvasRenderingContext2D, state: GameState): void {
    drawWindow(ctx, 44, 34, 872, 472, 'gold');
    ctx.font = 'bold 15px "Microsoft YaHei", sans-serif';
    const tabs = ['1.补给/牵引', '2.战车配件', '3.特殊弹柜', '4.人类/犬武具', '5.鬼烛·遗物合成'];
    const tabXs = [60, 198, 330, 464, 628];
    tabs.forEach((t, i) => {
      ctx.fillStyle = i === this.tabIdx ? '#ffe275' : '#a89f8c';
      ctx.fillText(i === this.tabIdx ? `【${t}】` : t, tabXs[i], 68);
    });
    ctx.fillStyle = '#5df29b';
    ctx.fillText(`${state.gold}G`, 826, 68);

    const tank = this.getSelectedTank(state);
    ctx.font = '14px "Microsoft YaHei", sans-serif';

    if (this.tabIdx === 0) {
      const unlocked = getUnlockedTanks(state);
      ctx.fillStyle = '#9ad8ff';
      ctx.fillText(
        unlocked.length > 0
          ? `当前已编入战车 (${unlocked.length}台): ${unlocked.map((t) => `${t.name}[${t.sp}SP]`).join('  ·  ')}`
          : '当前尚未回收战车（先探索 B-07 掩体或在荒原按 M 探测挖掘！）',
        76,
        116
      );
      if (tank) {
        drawTankSideView(ctx, tank, 610, 148, performance.now() / 1000, 0, false, 0.94);
      }
      const ops = [
        '一键补满全编队所有战车的装甲片 (SP) 与常规弹药',
        '免费紧急牵引服务（将全部战车拖回当前据点道路上）',
      ];
      ops.forEach((op, i) => {
        const sel = i === this.cursor;
        ctx.fillStyle = sel ? '#fff6b3' : '#dcd6c8';
        ctx.fillText(`${sel ? '▶ ' : '   '}${op}`, 76, 178 + i * 42);
      });
    } else if (this.tabIdx === 1) {
      ctx.fillStyle = '#7ee2ff';
      ctx.fillText(`目标安装战车 (按 Q/E 切换): 【${tank?.name ?? '无战车'}】`, 76, 100);
      SHOP_TANK_PARTS.forEach((id, i) => {
        const tpl = TANK_PART_TEMPLATES[id];
        const sel = i === this.cursor;
        if (sel) {
          ctx.fillStyle = 'rgba(255, 216, 117, 0.14)';
          ctx.fillRect(70, 114 + i * 36, 818, 30);
        }
        ctx.fillStyle = sel ? '#fff6b3' : '#dcd6c8';
        const spec = tpl.maxLoad ? `最大载重:${tpl.maxLoad}t` : `威力:${tpl.atk} · 自重:${tpl.weight}t`;
        ctx.fillText(`${sel ? '▶ ' : '   '}[${describeSlot(tpl.slot)}]  ${tpl.name}  (${spec})`, 78, 134 + i * 36);
        ctx.fillStyle = sel ? '#ffd875' : '#b8b09c';
        ctx.fillText(`${tpl.price} G`, 800, 134 + i * 36);
      });
      const curTpl = TANK_PART_TEMPLATES[SHOP_TANK_PARTS[this.cursor]];
      if (curTpl) {
        ctx.fillStyle = '#9ad8ff';
        ctx.fillText(`配件说明：${curTpl.desc}`, 78, 404);
      }
    } else if (this.tabIdx === 2) {
      ctx.fillStyle = '#7ee2ff';
      ctx.fillText(
        tank
          ? `装填战车 (按 Q/E 切换): 【${tank.name}】  特殊弹仓容量: ${getSpecialShellTotal(tank)} / ${tank.maxSpecialShells}`
          : '请先获取战车后再购买特殊炮弹！',
        76,
        104
      );
      const keys = Object.keys(SPECIAL_SHELL_CATALOG) as SpecialShellId[];
      keys.forEach((k, i) => {
        const sh = SPECIAL_SHELL_CATALOG[k];
        const owned = tank ? tank.specialShells[k] ?? 0 : 0;
        const sel = i === this.cursor;
        if (sel) {
          ctx.fillStyle = 'rgba(255, 216, 117, 0.14)';
          ctx.fillRect(70, 126 + i * 52, 818, 44);
        }
        ctx.fillStyle = sel ? '#fff6b3' : '#dcd6c8';
        ctx.fillText(`${sel ? '▶ ' : '   '}${sh.name}  (该车已装填: ${owned} 发)   —   单价 ${sh.price} G`, 78, 148 + i * 52);
        ctx.fillStyle = '#9db4d4';
        ctx.fillText(`      ${sh.desc}`, 78, 166 + i * 52);
      });
    } else if (this.tabIdx === 3) {
      const rows: { label: string; price: number; desc: string }[] = [];
      for (const id of SHOP_HUMAN_EQUIPS) {
        const eq = HUMAN_EQUIPS[id];
        const tag = eq.slot === 'relic' ? '灵异遗物' : eq.allowedClasses?.includes('dog') ? '鬼影专武' : '驭鬼武具';
        rows.push({
          label: `[${tag}]  ${eq.name}  (攻+${eq.atk} · 防+${eq.def})`,
          price: eq.price,
          desc: eq.desc,
        });
      }
      for (const id of [
        'med_pack',
        'ghost_blood_ampoule',
        'white_candle',
        'gold_seal_bag',
        'at_grenade',
        'sp_plate',
        'ammo_crate',
      ]) {
        const it = state.items.find((x) => x.id === id);
        if (!it) continue;
        rows.push({
          label: `[随身灵异道具]  ${it.name}  (持有: ${it.count})`,
          price: it.price,
          desc: it.desc,
        });
      }
      const start = Math.max(0, Math.min(this.cursor - 3, rows.length - 7));
      rows.slice(start, start + 7).forEach((r, idx) => {
        const i = start + idx;
        const sel = i === this.cursor;
        if (sel) {
          ctx.fillStyle = 'rgba(255, 216, 117, 0.14)';
          ctx.fillRect(70, 96 + idx * 38, 818, 32);
        }
        ctx.fillStyle = sel ? '#fff6b3' : '#dcd6c8';
        ctx.fillText(`${sel ? '▶ ' : '   '}${r.label}`, 78, 118 + idx * 38);
        ctx.fillStyle = sel ? '#ffd875' : '#b8b09c';
        ctx.fillText(`${r.price} G`, 804, 118 + idx * 38);
      });
      if (rows[this.cursor]) {
        ctx.fillStyle = '#9ad8ff';
        ctx.fillText(fitTextPx(ctx, `说明：${rows[this.cursor].desc}`, 810), 78, 404);
      }
    } else {
      // Tab 4: Ghost-Candle & Cursed Relic Synthesis Lab!
      ctx.fillStyle = '#ff9cf5';
      ctx.fillText(`当前持有【灵异媒介结晶】: ${state.spiritEssence} 个   （击败各类厉鬼或开启黄金封存箱获取）`, 76, 104);

      SYNTHESIS_RECIPES.forEach((rec, i) => {
        const sel = i === this.cursor;
        if (sel) {
          ctx.fillStyle = 'rgba(255, 156, 245, 0.14)';
          ctx.fillRect(70, 122 + i * 56, 818, 48);
        }
        const canAfford = state.spiritEssence >= rec.essenceCost && state.gold >= rec.goldCost;
        ctx.fillStyle = sel ? '#fff6b3' : canAfford ? '#e8edf7' : '#8b96ad';
        ctx.fillText(
          `${sel ? '▶ ' : '   '}${rec.name}   —   消耗: 媒介 ${rec.essenceCost} + ${rec.goldCost} G`,
          78,
          143 + i * 56
        );
        ctx.fillStyle = '#9db4d4';
        ctx.font = '13px "Microsoft YaHei", sans-serif';
        ctx.fillText(`      ${rec.desc}`, 78, 162 + i * 56);
        ctx.font = '14px "Microsoft YaHei", sans-serif';
      });
    }

    if (this.notice) {
      ctx.font = 'bold 14px "Microsoft YaHei", sans-serif';
      ctx.fillStyle = '#5df29b';
      ctx.fillText(fitTextPx(ctx, this.notice, 810), 78, 480);
    }
  }

  private renderChassisMod(ctx: CanvasRenderingContext2D, state: GameState): void {
    drawWindow(ctx, 52, 38, 856, 464, 'gold');
    ctx.font = 'bold 18px "Microsoft YaHei", sans-serif';
    ctx.fillStyle = '#ffd875';
    ctx.fillText('【黄岗村 · 鬼棺灵异开穴与黄金镀层工坊】 (Q/E切换载具 · X离开)', 78, 74);
    ctx.fillStyle = '#5df29b';
    ctx.fillText(`${state.gold} G`, 780, 74);

    const tank = this.getSelectedTank(state);
    if (!tank) {
      ctx.font = '16px "Microsoft YaHei", sans-serif';
      ctx.fillStyle = '#cfd6e6';
      ctx.fillText('你还没有可改造的战车！可先在隔壁出租战车行租车，或去挖掘【荒原猛犸】！', 110, 240);
      return;
    }

    drawWindow(ctx, 568, 104, 310, 220, 'blue');
    drawTankSideView(ctx, tank, 622, 146, performance.now() / 1000, 0, false, 0.88);
    ctx.font = 'bold 14px "Microsoft YaHei", sans-serif';
    ctx.fillStyle = '#7ee2ff';
    ctx.fillText(`当前改造战车：【${tank.name}】`, 586, 130);
    ctx.fillStyle = '#ffe275';
    ctx.fillText(`最大SP: ${getTankMaxSp(tank)} | 守备: ${getTankDefense(tank)}`, 586, 304);

    const paintLabels: Record<TankPaintId, string> = {
      default: '原厂纯金漆',
      crimson_eye: '五层猩红漆',
      abyss_cyan: '冥府青黑漆',
      obsidian_gold: '暗夜黑金漆',
      pale_bone: '白烛骨灰漆',
    };
    const ops = [
      `改造第 1 穴位 [当前: ${describeHole(tank.holes[0])}]  —  220 G`,
      `改造第 2 穴位 [当前: ${describeHole(tank.holes[1])}]  —  220 G`,
      `改造第 3 穴位 [当前: ${describeHole(tank.holes[2])}]  —  220 G`,
      `焊接复合反应装甲 (守备 Lv.${tank.defUpgradeLv}/5 · 防御+12)  —  300 G`,
      `扩建特殊炮弹架 (弹仓 Lv.${tank.shellCapUpgradeLv}/3 · 上限+6发)  —  260 G`,
      `🎨 喷涂灵异涂装 [当前: ${paintLabels[tank.paintId ?? 'default']}]  —  120 G`,
      `🏷 变更战术呼号 [当前: ${tank.name}]  —  免费切换`,
    ];
    ctx.font = '14px "Microsoft YaHei", sans-serif';
    ops.forEach((op, i) => {
      const sel = i === this.cursor;
      if (sel) {
        ctx.fillStyle = 'rgba(255, 216, 117, 0.14)';
        ctx.fillRect(74, 108 + i * 47, 476, 36);
      }
      ctx.fillStyle = sel ? '#fff6b3' : '#dcd6c8';
      ctx.fillText(fitTextPx(ctx, `${sel ? '▶ ' : '   '}${op}`, 464), 82, 131 + i * 47);
    });

    if (this.notice) {
      ctx.font = 'bold 14px "Microsoft YaHei", sans-serif';
      ctx.fillStyle = '#5df29b';
      ctx.fillText(fitTextPx(ctx, this.notice, 800), 82, 474);
    }
  }

  private renderRental(ctx: CanvasRenderingContext2D, state: GameState): void {
    drawWindow(ctx, 110, 70, 740, 400, 'rust');
    const wasp = state.tanks.find((t) => t.id === 'red_wasp')!;
    ctx.font = 'bold 20px "Microsoft YaHei", sans-serif';
    ctx.fillStyle = '#ffd875';
    ctx.fillText('【黄岗村 · 灵异出租车站台】 (按 X 离开)', 146, 112);

    drawWindow(ctx, 512, 134, 304, 200, 'gold');
    drawTankSideView(ctx, wasp, 568, 174, performance.now() / 1000, 0, false, 0.88);
    ctx.font = '13px "Microsoft YaHei", sans-serif';
    ctx.fillStyle = '#ffe275';
    ctx.fillText('契约灵异车：【鬼出租车】 (搭载红白鬼烛阵列)', 524, 158);

    const ops = [
      wasp.unlocked ? '【契约生效中】鬼出租车已在编队随行' : '★ 点燃引路香契约【鬼出租车】（战利品10%买命鬼钱分成）',
      '解除灵异契约（送走鬼出租车，停止抽取分成）',
    ];
    ctx.font = '16px "Microsoft YaHei", sans-serif';
    ops.forEach((op, i) => {
      const sel = i === this.cursor;
      ctx.fillStyle = sel ? '#fff6b3' : '#dcd6c8';
      ctx.fillText(`${sel ? '▶ ' : '   '}${op}`, 146, 188 + i * 48);
    });

    if (this.notice) {
      ctx.font = 'bold 14px "Microsoft YaHei", sans-serif';
      ctx.fillStyle = '#5df29b';
      ctx.fillText(fitTextPx(ctx, this.notice, 660), 146, 434);
    }
  }

  private renderTeleport(ctx: CanvasRenderingContext2D, state: GameState): void {
    drawWindow(ctx, 160, 96, 640, 348, 'rust');
    ctx.font = 'bold 20px "Microsoft YaHei", sans-serif';
    ctx.fillStyle = '#ff6b6b';
    ctx.fillText('👁 鬼眼鬼域 · 跨据点折跃红门 (按 X 取消)', 210, 140);

    const towns: MapId[] = ['rust_anchor', 'iron_anvil'];
    ctx.font = '16px "Microsoft YaHei", sans-serif';
    towns.forEach((tid, i) => {
      const sel = i === this.cursor;
      ctx.fillStyle = sel ? '#fff6b3' : '#cfd6e6';
      const here = tid === state.mapId ? ' (当前所在)' : ' — 连同全队战车瞬间传真转移！';
      ctx.fillText(`${sel ? '▶ ' : '   '}${MAPS[tid].name}${here}`, 204, 206 + i * 48);
    });

    if (this.notice) {
      ctx.fillStyle = '#5df29b';
      ctx.fillText(this.notice, 204, 398);
    }
  }
}
