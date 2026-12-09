// Data-Driven Cutscene, Full-Screen CG Theater, Branching Dialogue & Event Script Engine

import { sound } from '../audio/synth.ts';
import { HUMAN_EQUIPS, makeTankPart } from '../data/catalog.ts';
import { getCgEntry } from '../data/cgCatalog.ts';
import { addItem, getActiveParty, getUnlockedTanks, unlockAndAssignTank } from '../state/gameState.ts';
import type { BattleBgId, GameState, MapId, ScriptCommand } from '../types.ts';
import type { ActivePanel } from '../ui/panels.ts';
import { unlockCgGlobal } from './saveManager.ts';

export interface ScriptHooks {
  onFlash: (color: string, duration: number) => void;
  onOpenPanel: (panel: ActivePanel) => void;
  onTeleport: (mapId: MapId, x: number, y: number) => void;
  onBattle: (enemies: string[], bg: BattleBgId, onWin?: ScriptCommand[]) => void;
}

export class ScriptRunner {
  private queue: ScriptCommand[] = [];
  private choiceCursor = 0;
  private cgLineIdx = 0;
  private cgElapsed = 0;

  public get isActive(): boolean {
    return this.queue.length > 0;
  }

  public get current(): ScriptCommand | null {
    return this.queue[0] ?? null;
  }

  public get selectedOption(): number {
    return this.choiceCursor;
  }

  public get currentCgLineIdx(): number {
    return this.cgLineIdx;
  }

  public get currentCgElapsed(): number {
    return this.cgElapsed;
  }

  public update(dt: number): void {
    if (this.current?.op === 'cg') {
      this.cgElapsed += dt;
    }
  }

  public setSelectedOption(idx: number): void {
    const cur = this.current;
    if (cur && cur.op === 'choice' && idx >= 0 && idx < cur.options.length) {
      this.choiceCursor = idx;
    }
  }

  public reset(): void {
    this.queue = [];
    this.choiceCursor = 0;
    this.cgLineIdx = 0;
    this.cgElapsed = 0;
  }

  public run(commands: ScriptCommand[], state: GameState, hooks: ScriptHooks): void {
    this.queue = [...commands];
    this.choiceCursor = 0;
    this.cgLineIdx = 0;
    this.cgElapsed = 0;
    this.stepInstantOps(state, hooks);
  }

  public handleKey(code: string, state: GameState, hooks: ScriptHooks): void {
    const cur = this.current;
    if (!cur) return;

    if (cur.op === 'cg') {
      const entry = getCgEntry(cur.cgId);
      const lines = cur.lines ?? entry?.galleryLines ?? ['……'];
      if (code === 'ShiftLeft' || code === 'ShiftRight' || code === 'Escape') {
        sound.sfx('confirm');
        this.queue.shift();
        this.cgLineIdx = 0;
        this.cgElapsed = 0;
        this.stepInstantOps(state, hooks);
        return;
      }
      if (code === 'KeyZ' || code === 'KeyJ' || code === 'Enter' || code === 'Space') {
        sound.sfx('cursor');
        if (this.cgLineIdx + 1 < lines.length) {
          this.cgLineIdx++;
        } else {
          this.queue.shift();
          this.cgLineIdx = 0;
          this.cgElapsed = 0;
          this.stepInstantOps(state, hooks);
        }
      }
      return;
    }

    if (cur.op === 'say') {
      if (code === 'KeyZ' || code === 'KeyJ' || code === 'Enter' || code === 'Space') {
        sound.sfx('cursor');
        this.queue.shift();
        this.stepInstantOps(state, hooks);
      }
    } else if (cur.op === 'choice') {
      if (code === 'ArrowUp' || code === 'KeyW') {
        this.choiceCursor = (this.choiceCursor - 1 + cur.options.length) % cur.options.length;
        sound.sfx('cursor');
      } else if (code === 'ArrowDown' || code === 'KeyS') {
        this.choiceCursor = (this.choiceCursor + 1) % cur.options.length;
        sound.sfx('cursor');
      } else if (code === 'KeyZ' || code === 'KeyJ' || code === 'Enter' || code === 'Space') {
        const picked = cur.options[this.choiceCursor];
        sound.sfx('confirm');
        this.queue.shift();
        if (picked?.steps && picked.steps.length > 0) {
          this.queue.unshift(...picked.steps);
        }
        this.choiceCursor = 0;
        this.stepInstantOps(state, hooks);
      }
    }
  }

  private stepInstantOps(state: GameState, hooks: ScriptHooks): void {
    while (this.queue.length > 0) {
      const cmd = this.queue[0];
      if (cmd.op === 'cg') {
        unlockCgGlobal(cmd.cgId, state);
        this.cgLineIdx = 0;
        this.cgElapsed = 0;
        return; // Wait for player to enjoy & advance full-screen CG!
      }
      if (cmd.op === 'say' || cmd.op === 'choice') {
        return; // Wait for player input
      }

      this.queue.shift();
      switch (cmd.op) {
        case 'flash':
          hooks.onFlash(cmd.color ?? 'rgba(130,235,255,0.75)', cmd.duration ?? 0.55);
          break;
        case 'sfx':
          sound.sfx(cmd.name as Parameters<typeof sound.sfx>[0]);
          break;
        case 'setFlag': {
          const prev = state.flags[cmd.flag];
          state.flags[cmd.flag] = cmd.value;
          if (prev !== true && cmd.value === true) {
            if (cmd.flag === 'furenCleared') {
              const yang = state.party.find((p) => p.id === 'kain');
              if (yang) {
                yang.maxHp += 32;
                yang.hp = yang.maxHp;
                yang.baseAtk += 14;
                yang.speed += 3;
              }
              state.spiritEssence += 12;
            } else if (cmd.flag === 'coffinInspected') {
              for (const m of state.party) {
                m.maxHp += 24;
                m.hp = m.maxHp;
                m.baseDef += 8;
              }
              state.spiritEssence += 14;
            } else if (cmd.flag === 'xiaoqiangDefeated') {
              for (const m of state.party) {
                m.baseAtk += 10;
                m.driveSkill += 6;
              }
              state.spiritEssence += 15;
            } else if (cmd.flag === 'zhaoConfronted') {
              // 头七复活·三鬼平衡觉醒！
              const yang = state.party.find((p) => p.id === 'kain');
              if (yang) {
                yang.maxHp += 55;
                yang.hp = yang.maxHp;
                yang.baseAtk += 22;
                yang.baseDef += 12;
                yang.driveSkill += 12;
              }
              for (const t of state.tanks) {
                t.specialShells.cement_shell = (t.specialShells.cement_shell ?? 0) + 3;
                t.specialShells.ap_shell = (t.specialShells.ap_shell ?? 0) + 3;
              }
              state.spiritEssence += 18;
            }
          }
          break;
        }
        case 'giveGold':
          state.gold += cmd.amount;
          break;
        case 'giveItem':
          addItem(state, cmd.itemId, cmd.count ?? 1);
          break;
        case 'giveGear': {
          const eq = HUMAN_EQUIPS[cmd.equipId];
          if (eq) state.humanGearBag.push(eq);
          break;
        }
        case 'giveTankPart': {
          const part = makeTankPart(cmd.partId);
          const targetTank = getUnlockedTanks(state)[0] ?? state.tanks[0];
          targetTank.storage.push(part);
          break;
        }
        case 'recruit': {
          const m = state.party.find((p) => p.id === cmd.memberId);
          if (m) m.inParty = true;
          break;
        }
        case 'unlockTank':
          unlockAndAssignTank(state, cmd.tankId, cmd.mountNow ?? true);
          break;
        case 'healParty':
          for (const m of getActiveParty(state)) m.hp = m.maxHp;
          break;
        case 'openPanel':
          hooks.onOpenPanel(cmd.panel);
          return;
        case 'teleport':
          hooks.onTeleport(cmd.mapId, cmd.x, cmd.y);
          break;
        case 'battle': {
          const remaining = [...this.queue];
          this.queue = [];
          hooks.onBattle(cmd.enemies, cmd.bg, [...(cmd.onWin ?? []), ...remaining]);
          return;
        }
      }
    }
  }
}
