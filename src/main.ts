import { sound } from './audio/synth.ts';
import { BattleScene, type BattleResult } from './battle/battleScene.ts';
import { BURIED_TREASURES, HUMAN_EQUIPS, makeTankPart } from './data/catalog.ts';
import { CG_ARCHIVE, getCgEntry } from './data/cgCatalog.ts';
import { STORY, STORY_SCRIPTS } from './data/story.ts';
import { initDevStudio } from './dev/devTools.ts';
import {
  getAutoSaveSummary,
  getUnlockedCgIds,
  listSaveSlots,
  loadAutoSave,
  loadFromSlot,
  saveAutoSlot,
} from './engine/saveManager.ts';
import { ScriptRunner, type ScriptHooks } from './engine/scriptRunner.ts';
import {
  drawBattlePartyMember,
  drawEnemySprite,
  drawOverworldActor,
  drawTankSideView,
  drawTankTopDown,
  getAssetImage,
} from './gfx/sprites.ts';
import {
  addItem,
  createInitialState,
  equipTankPart,
  getActiveParty,
  getTankMaxSp,
  getUnlockedTanks,
  toggleMount,
  unlockAndAssignTank,
} from './state/gameState.ts';
import type { BattleBgId, Direction, GameState, MapId, ScriptCommand, TankState } from './types.ts';
import {
  hitTestCgGalleryCard,
  renderCgGalleryScreen,
  renderFullScreenCgScene,
} from './ui/cgTheater.ts';
import { PanelController, type ActivePanel, type PanelCallbacks } from './ui/panels.ts';
import { SCREEN_H, SCREEN_W, drawWindow, fitTextPx, wrapLinesPx } from './ui/uiDraw.ts';
import { MAPS, TILE_SIZE, drawMapTile, isTileWalkable } from './world/maps.ts';

class IronEchoesGame {
  private canvas: HTMLCanvasElement;
  private ctx: CanvasRenderingContext2D;
  private state: GameState;
  private panels = new PanelController();
  private scripts = new ScriptRunner();
  private battle: BattleScene | null = null;

  private mode: 'title' | 'cg_gallery' | 'explore' | 'battle' = 'title';
  private returnModeAfterGallery: 'title' | 'explore' = 'title';
  private titleCursor = 0;
  private galleryCursor = 0;
  private galleryReplay: { cgId: string; lineIdx: number; elapsed: number } | null = null;

  private animTime = 0;
  private stepPhase = 0;
  private moveCooldown = 0;
  private renderX = 12;
  private renderY = 11;
  private trailHistory: { x: number; y: number; facing: Direction }[] = [];
  private encounterGraceSteps = 4;
  private heldDirs = new Set<Direction>();
  private screenFlash = { color: 'rgba(130,235,255,0.7)', timer: 0 };
  private radarScan = { timer: 0, pingTile: null as { x: number; y: number } | null };
  private bannerToast = { text: '', timer: 0 };
  private showMinimap = true;
  private dustMotes: { x: number; y: number; vx: number; vy: number; sz: number }[] = [];
  private titleDemoTanks: [TankState, TankState];
  private actCard: { act: string; title: string; sub: string; timer: number; maxTimer: number } | null = null;
  private shownActCards = new Set<string>();

  constructor(canvas: HTMLCanvasElement) {
    this.canvas = canvas;
    this.ctx = canvas.getContext('2d')!;
    this.state = createInitialState();
    const demoInit = createInitialState();
    const demoWolf = demoInit.tanks[0];
    demoWolf.mainGun = makeTankPart('gun_205crimson');
    demoWolf.subGun = makeTankPart('sub_vulcan');
    demoWolf.se = makeTankPart('se_storm4');
    this.titleDemoTanks = [demoWolf, demoInit.tanks[1]];
    for (let i = 0; i < 28; i++) {
      this.dustMotes.push({
        x: Math.random() * SCREEN_W,
        y: Math.random() * SCREEN_H,
        vx: 12 + Math.random() * 18,
        vy: -4 + Math.random() * 8,
        sz: 2 + Math.floor(Math.random() * 2),
      });
    }
    if (getAutoSaveSummary() || listSaveSlots().some((s) => s.exists)) {
      this.titleCursor = 1;
    }
    this.bindInput();
  }

  public getState(): GameState {
    return this.state;
  }

  private resetTransientState(clearScripts = true): void {
    this.radarScan = { timer: 0, pingTile: null };
    this.bannerToast = { text: '', timer: 0 };
    this.actCard = null;
    this.trailHistory = [];
    this.encounterGraceSteps = 0;
    this.galleryReplay = null;
    this.heldDirs.clear();
    if (clearScripts) {
      this.scripts.reset();
    }
  }

  private triggerActCard(key: string, act: string, title: string, sub: string): void {
    if (this.shownActCards.has(key)) return;
    this.shownActCards.add(key);
    this.actCard = { act, title, sub, timer: 2.8, maxTimer: 2.8 };
  }

  public setState(next: GameState): void {
    this.resetTransientState(true);
    this.shownActCards.clear();
    this.state = next;
    this.renderX = next.x;
    this.renderY = next.y;
    this.mode = 'explore';
    this.battle = null;
    this.panels.active = 'none';
    sound.playBgm(MAPS[this.state.mapId].bgm);
  }

  public openCgGallery(): void {
    if (this.mode === 'battle') return;
    if (this.mode === 'cg_gallery') {
      this.closeCgGallery();
      return;
    }
    this.returnModeAfterGallery = this.mode === 'title' ? 'title' : 'explore';
    this.mode = 'cg_gallery';
    this.galleryReplay = null;
    this.panels.active = 'none';
    sound.sfx('confirm');
  }

  private closeCgGallery(): void {
    this.galleryReplay = null;
    this.mode = this.returnModeAfterGallery;
    sound.sfx('cancel');
  }

  public teleportTo(mapId: MapId, x: number, y: number, fromScript = false): void {
    this.resetTransientState(!fromScript);
    this.mode = 'explore';
    this.battle = null;
    this.panels.active = 'none';
    this.state.mapId = mapId;
    this.state.x = x;
    this.state.y = y;
    this.renderX = x;
    this.renderY = y;
    this.encounterGraceSteps = 8;
    if (!MAPS[mapId].allowsTank) {
      this.state.fleetMounted = false;
    }
    if (this.state.fleetMounted) {
      for (const t of getUnlockedTanks(this.state)) {
        t.mapId = mapId;
        t.x = x;
        t.y = y;
      }
    }
    sound.playBgm(MAPS[mapId].bgm);
    saveAutoSlot(this.state);
    this.showToast(`已抵达：${MAPS[mapId].name}`);
    if (mapId === 'iron_anvil') {
      this.triggerActCard('act2', '第 二 幕', '黄岗村 · 血色鬼棺', '整个村子本身就是一只无解的鬼');
    } else if (mapId === 'xiaoqiang_club') {
      this.triggerActCard('act3', '第 三 幕', '小强俱乐部 · 暗战', '刺青恶鬼反戈 · 围剿寄生死骨');
    } else if (mapId === 'republic_mansion') {
      this.triggerActCard('act4', '第 四 幕', '民国古宅 · 头七复活', '铜镜 · 鬼绳 · 鬼影三鬼死机豪赌');
    }
  }

  private get scriptHooks(): ScriptHooks {
    return {
      onFlash: (color, duration) => {
        this.screenFlash = { color, timer: duration };
      },
      onOpenPanel: (panel: ActivePanel) => {
        this.panels.open(panel);
      },
      onTeleport: (mapId, x, y) => {
        this.teleportTo(mapId, x, y, true);
      },
      onBattle: (enemies, bg, onWin) => {
        this.launchBattle(enemies, bg, (res) => {
          if (res.outcome === 'victory') {
            if (res.bountyDefeatedId) {
              const b = this.state.bounties.find((x) => x.id === res.bountyDefeatedId);
              if (b) b.defeated = true;
            }
            if (onWin && onWin.length > 0) {
              this.scripts.run(onWin, this.state, this.scriptHooks);
            }
          }
        });
      },
    };
  }

  private get panelCallbacks(): PanelCallbacks {
    return {
      onReplaceState: (st) => this.setState(st),
      onTriggerDetector: () => this.useMetalDetector(),
      onWarpToTown: (townId) => {
        this.resetTransientState(true);
        this.screenFlash = { color: 'rgba(255, 72, 92, 0.78)', timer: 0.48 };
        const tx = townId === 'rust_anchor' ? 13 : 19;
        const ty = townId === 'rust_anchor' ? 8 : 5;
        this.state.mapId = townId;
        this.state.x = tx;
        this.state.y = ty;
        this.renderX = tx;
        this.renderY = ty;
        for (const t of getUnlockedTanks(this.state)) {
          t.mapId = townId;
          t.x = 12;
          t.y = 7;
        }
        this.state.fleetMounted = false;
        sound.playBgm(MAPS[townId].bgm);
        saveAutoSlot(this.state);
        this.showToast(`⚡ 鬼域折跃完成！全队与载具已抵达【${MAPS[townId].name}】！`);
      },
    };
  }

  private bindInput(): void {
    const codeToDir = (code: string): Direction | null => {
      if (code === 'ArrowUp' || code === 'KeyW') return 'up';
      if (code === 'ArrowDown' || code === 'KeyS') return 'down';
      if (code === 'ArrowLeft' || code === 'KeyA') return 'left';
      if (code === 'ArrowRight' || code === 'KeyD') return 'right';
      return null;
    };

    window.addEventListener('keydown', (e) => {
      if ((e.target as HTMLElement)?.tagName === 'INPUT' || (e.target as HTMLElement)?.tagName === 'SELECT') {
        return;
      }
      if (e.code === 'F2') {
        e.preventDefault();
        devStudio.toggle();
        return;
      }
      if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space', 'Tab'].includes(e.code)) {
        e.preventDefault();
      }
      sound.unlock();
      const normCode =
        e.code ||
        (e.key === 'z' || e.key === 'Z' ? 'KeyZ' : e.key === 'x' || e.key === 'X' ? 'KeyX' : e.key === 'g' || e.key === 'G' ? 'KeyG' : e.key);
      const d = codeToDir(normCode);
      if (d) this.heldDirs.add(d);
      const isShift = normCode === 'ShiftLeft' || normCode === 'ShiftRight';
      if (this.scripts.isActive) {
        if (!e.repeat || isShift) {
          this.onKeyPress(normCode);
        }
      } else if (!e.repeat || this.mode === 'battle' || this.panels.active !== 'none') {
        this.onKeyPress(normCode);
      }
    });

    window.addEventListener('keyup', (e) => {
      const d = codeToDir(e.code);
      if (d) this.heldDirs.delete(d);
    });

    window.addEventListener('blur', () => {
      this.heldDirs.clear();
    });

    document.addEventListener('visibilitychange', () => {
      if (document.hidden) this.heldDirs.clear();
    });

    document.querySelectorAll<HTMLButtonElement>('.touch-pad button').forEach((btn) => {
      const code = btn.dataset.key!;
      const d = codeToDir(code);
      btn.addEventListener('pointerdown', (e) => {
        e.preventDefault();
        sound.unlock();
        if (d) this.heldDirs.add(d);
        this.onKeyPress(code);
      });
      btn.addEventListener('pointerup', () => {
        if (d) this.heldDirs.delete(d);
      });
      btn.addEventListener('pointerleave', () => {
        if (d) this.heldDirs.delete(d);
      });
      btn.addEventListener('pointercancel', () => {
        if (d) this.heldDirs.delete(d);
      });
    });

    this.canvas.addEventListener('pointerdown', (e) => {
      sound.unlock();
      const rect = this.canvas.getBoundingClientRect();
      const cx = ((e.clientX - rect.left) / Math.max(1, rect.width)) * SCREEN_W;
      const cy = ((e.clientY - rect.top) / Math.max(1, rect.height)) * SCREEN_H;

      if (this.mode === 'title') {
        if (cx >= 290 && cx <= 670 && cy >= 412 && cy <= 526) {
          const idx = Math.max(0, Math.min(2, Math.floor((cy - 418) / 34)));
          this.titleCursor = idx;
          this.confirmTitleSelection();
        } else {
          this.confirmTitleSelection();
        }
        return;
      }

      if (this.mode === 'cg_gallery') {
        if (this.galleryReplay) {
          this.advanceGalleryReplay();
          return;
        }
        const hit = hitTestCgGalleryCard(cx, cy);
        if (hit === 'back') {
          this.closeCgGallery();
        } else if (typeof hit === 'number') {
          this.galleryCursor = hit;
          this.tryOpenGallerySelectedCg();
        }
        return;
      }

      if (this.mode === 'battle' && this.battle) {
        this.battle.handlePointer(cx, cy);
        return;
      }

      if (this.scripts.isActive) {
        const cur = this.scripts.current;
        if (cur?.op === 'choice') {
          for (let i = 0; i < cur.options.length; i++) {
            const ry = 262 + i * 42;
            if (cx >= 160 && cx <= 800 && cy >= ry && cy <= ry + 38) {
              this.scripts.setSelectedOption(i);
              this.scripts.handleKey('Enter', this.state, this.scriptHooks);
              return;
            }
          }
        } else {
          this.scripts.handleKey('Enter', this.state, this.scriptHooks);
        }
        return;
      }

      if (this.panels.active !== 'none') {
        if (this.panels.handlePointer(cx, cy)) return;
        if (cx < 44 || cx > 916 || cy < 28 || cy > 512) {
          this.panels.close();
        }
        return;
      }

      // Overworld HUD quick clicks: Top-right Menu button, CG Gallery button, or Minimap toggle
      if (cy >= 12 && cy <= 54 && cx >= 852 && cx <= 944) {
        this.panels.open('menu');
        return;
      }
      if (cy >= 56 && cy <= 84 && cx >= 662 && cx <= 768) {
        this.openCgGallery();
        return;
      }
      if (this.showMinimap && cx >= 776 && cx <= 944 && cy >= 386 && cy <= 526) {
        this.showMinimap = false;
        sound.sfx('cursor');
        return;
      }

      const map = MAPS[this.state.mapId];
      const S = TILE_SIZE;
      const camX =
        map.width * S <= SCREEN_W
          ? Math.round((map.width * S - SCREEN_W) / 2)
          : Math.max(0, Math.min(map.width * S - SCREEN_W, this.renderX * S - SCREEN_W / 2 + S / 2));
      const camY =
        map.height * S <= SCREEN_H
          ? Math.round((map.height * S - SCREEN_H) / 2)
          : Math.max(0, Math.min(map.height * S - SCREEN_H, this.renderY * S - SCREEN_H / 2 + S / 2));
      const psx = this.renderX * S - camX + S / 2;
      const psy = this.renderY * S - camY + S / 2;
      const dx = cx - psx;
      const dy = cy - psy;
      if (Math.hypot(dx, dy) <= 28) {
        this.interactAhead();
      } else if (this.moveCooldown <= 0) {
        const dir: Direction =
          Math.abs(dx) > Math.abs(dy) ? (dx > 0 ? 'right' : 'left') : (dy > 0 ? 'down' : 'up');
        this.state.facing = dir;
        const adx = dir === 'left' ? -1 : dir === 'right' ? 1 : 0;
        const ady = dir === 'up' ? -1 : dir === 'down' ? 1 : 0;
        if (Math.hypot(dx, dy) <= 68) {
          const tileAhead = map.tiles[this.state.y + ady]?.[this.state.x + adx];
          const npcAhead = map.npcs.some(
            (n) =>
              (!n.visibleFlag || Boolean(this.state.flags[n.visibleFlag.flag]) === n.visibleFlag.equals) &&
              n.x === this.state.x + adx &&
              n.y === this.state.y + ady
          );
          if (npcAhead || tileAhead === 'chest' || tileAhead === 'altar_paper' || tileAhead === 'coffin' || tileAhead === 'vending') {
            this.interactAhead();
            return;
          }
        }
        this.tryStep(dir);
      }
    });
  }

  private tryOpenGallerySelectedCg(): void {
    const entry = CG_ARCHIVE[this.galleryCursor];
    if (!entry) return;
    const unlocked = getUnlockedCgIds(this.state);
    if (!unlocked.includes(entry.id)) {
      sound.sfx('cancel');
      return;
    }
    sound.sfx('confirm');
    this.galleryReplay = { cgId: entry.id, lineIdx: 0, elapsed: 0 };
  }

  private advanceGalleryReplay(): void {
    if (!this.galleryReplay) return;
    const entry = getCgEntry(this.galleryReplay.cgId);
    const total = entry?.galleryLines.length ?? 1;
    sound.sfx('cursor');
    if (this.galleryReplay.lineIdx + 1 < total) {
      this.galleryReplay.lineIdx++;
    } else {
      this.galleryReplay = null;
    }
  }

  private confirmTitleSelection(): void {
    if (this.titleCursor === 0) {
      sound.sfx('confirm');
      this.resetTransientState(true);
      this.shownActCards.clear();
      this.state = createInitialState();
      this.renderX = this.state.x;
      this.renderY = this.state.y;
      this.mode = 'explore';
      sound.playBgm(MAPS[this.state.mapId].bgm);
      this.state.flags.introSeen = true;
      this.scripts.run(STORY_SCRIPTS.prologue, this.state, this.scriptHooks);
      this.triggerActCard('act1', '序章 · 第一幕', '七中鬼敲门 · 绝境觉醒', '高三晚自习 · 从普通人到鬼眼驭鬼者');
    } else if (this.titleCursor === 1) {
      const autoLoaded = loadAutoSave();
      if (autoLoaded) {
        sound.sfx('warp');
        this.setState(autoLoaded);
        this.showToast(`已从自动存档继续（${MAPS[autoLoaded.mapId]?.name ?? autoLoaded.mapId}）！`);
        return;
      }
      const firstExist = listSaveSlots().find((s) => s.exists);
      if (!firstExist) {
        sound.sfx('cancel');
        this.titleCursor = 0;
        this.confirmTitleSelection();
        return;
      }
      const loaded = loadFromSlot(firstExist.slot);
      if (loaded) {
        sound.sfx('warp');
        this.setState(loaded);
        this.showToast(`已读取存档槽 #${firstExist.slot}！`);
      }
    } else {
      this.openCgGallery();
    }
  }

  private onKeyPress(code: string): void {
    if (this.mode === 'title') {
      if (code === 'ArrowUp' || code === 'KeyW') {
        this.titleCursor = (this.titleCursor + 2) % 3;
        sound.sfx('cursor');
      } else if (code === 'ArrowDown' || code === 'KeyS') {
        this.titleCursor = (this.titleCursor + 1) % 3;
        sound.sfx('cursor');
      } else if (code === 'KeyG') {
        this.openCgGallery();
      } else if (code === 'KeyZ' || code === 'KeyJ' || code === 'Enter' || code === 'Space') {
        this.confirmTitleSelection();
      }
      return;
    }

    if (this.mode === 'cg_gallery') {
      if (this.galleryReplay) {
        if (code === 'Escape' || code === 'KeyX' || code === 'ShiftLeft' || code === 'ShiftRight') {
          this.galleryReplay = null;
          sound.sfx('cancel');
        } else if (code === 'KeyZ' || code === 'KeyJ' || code === 'Enter' || code === 'Space') {
          this.advanceGalleryReplay();
        }
        return;
      }
      if (code === 'Escape' || code === 'KeyX' || code === 'KeyG') {
        this.closeCgGallery();
      } else if (code === 'ArrowLeft' || code === 'KeyA') {
        this.galleryCursor = (this.galleryCursor + CG_ARCHIVE.length - 1) % CG_ARCHIVE.length;
        sound.sfx('cursor');
      } else if (code === 'ArrowRight' || code === 'KeyD') {
        this.galleryCursor = (this.galleryCursor + 1) % CG_ARCHIVE.length;
        sound.sfx('cursor');
      } else if (code === 'ArrowUp' || code === 'KeyW' || code === 'ArrowDown' || code === 'KeyS') {
        this.galleryCursor = (this.galleryCursor + 4) % CG_ARCHIVE.length;
        sound.sfx('cursor');
      } else if (code === 'KeyZ' || code === 'KeyJ' || code === 'Enter' || code === 'Space') {
        this.tryOpenGallerySelectedCg();
      }
      return;
    }

    if (this.mode === 'battle' && this.battle) {
      this.battle.handleKey(code);
      return;
    }

    if (this.scripts.isActive) {
      this.scripts.handleKey(code, this.state, this.scriptHooks);
      return;
    }

    if (this.panels.active !== 'none') {
      this.panels.handleKey(code, this.state, MAPS[this.state.mapId].allowsTank, this.panelCallbacks);
      return;
    }

    const tapDir: Direction | null =
      code === 'ArrowUp' || code === 'KeyW' ? 'up' :
      code === 'ArrowDown' || code === 'KeyS' ? 'down' :
      code === 'ArrowLeft' || code === 'KeyA' ? 'left' :
      code === 'ArrowRight' || code === 'KeyD' ? 'right' : null;
    if (tapDir) {
      if (this.moveCooldown <= 0) {
        this.tryStep(tapDir);
      }
      return;
    }

    if (code === 'KeyX' || code === 'KeyK' || code === 'Escape') {
      this.panels.open('menu');
    } else if (code === 'KeyG') {
      this.openCgGallery();
    } else if (code === 'KeyV') {
      const res = toggleMount(this.state, MAPS[this.state.mapId].allowsTank);
      sound.sfx(res.ok ? 'mount' : 'cancel');
      this.showToast(res.msg);
    } else if (code === 'KeyM') {
      this.useMetalDetector();
    } else if (code === 'Tab') {
      this.showMinimap = !this.showMinimap;
      sound.sfx('cursor');
    } else if (code === 'KeyZ' || code === 'KeyJ' || code === 'Enter' || code === 'Space') {
      this.interactAhead();
    }
  }

  private showToast(msg: string): void {
    this.bannerToast = { text: msg, timer: 3.0 };
  }

  private runSay(lines: string[], speaker?: string): void {
    const steps: ScriptCommand[] = lines.map((text) => ({ op: 'say', speaker, text }));
    this.scripts.run(steps, this.state, this.scriptHooks);
  }

  public useMetalDetector(): void {
    sound.sfx('radar');
    this.radarScan = { timer: 1.4, pingTile: null };

    const remaining = BURIED_TREASURES.filter(
      (b) => b.mapId === this.state.mapId && !this.state.foundBuriedIds.includes(b.id)
    );
    if (remaining.length === 0) {
      this.showToast('📡 灵异雷达：当前地图未检测到未发掘的埋藏灵异反应。');
      return;
    }

    remaining.sort(
      (a, b) =>
        Math.hypot(a.x - this.state.x, a.y - this.state.y) -
        Math.hypot(b.x - this.state.x, b.y - this.state.y)
    );
    const nearest = remaining[0];
    const dist = Math.round(Math.hypot(nearest.x - this.state.x, nearest.y - this.state.y));

    if (dist <= 1) {
      this.excavateTreasure(nearest);
      return;
    }

    if (dist <= 10) {
      this.radarScan.pingTile = { x: nearest.x, y: nearest.y };
    }
    const dx = nearest.x - this.state.x;
    const dy = nearest.y - this.state.y;
    const dirHint = `${dy < -1 ? '北' : dy > 1 ? '南' : ''}${dx < -1 ? '西' : dx > 1 ? '东' : ''}` || '脚下附近';
    this.showToast(`📡 嘀嘀嘀！${dirHint}方向约 ${dist} 步处有强烈灵异埋藏反应！（走近再按M挖掘）`);
  }

  private excavateTreasure(b: (typeof BURIED_TREASURES)[number]): void {
    this.state.foundBuriedIds.push(b.id);
    sound.sfx('heal');
    if (b.rewardKind === 'tank_unlock') {
      unlockAndAssignTank(this.state, b.rewardId, true);
      if (b.rewardId === 'sand_bison') {
        this.scripts.run(STORY_SCRIPTS.ghostBusExcavatedCg, this.state, this.scriptHooks);
      } else {
        this.runSay([`⛏ 成功发掘出${b.label}`], '灵异探宝');
      }
    } else if (b.rewardKind === 'tank_part') {
      const part = makeTankPart(b.rewardId);
      const targetTank = getUnlockedTanks(this.state)[0] ?? this.state.tanks[0];
      targetTank.storage.push(part);
      this.runSay(
        [`⛏ 发掘成功！发现了${b.label}`, `已存入载具【${targetTank.name}】备件货仓！（按 X -> 3.多车改装 安装）`],
        '灵异探宝'
      );
    } else if (b.rewardKind === 'human_equip') {
      const eq = HUMAN_EQUIPS[b.rewardId];
      if (eq) {
        this.state.humanGearBag.push(eq);
        this.state.spiritEssence += 5;
        this.runSay(
          [
            `⛏ 撬开焊死的铅金封存匣！发掘出${b.label}`,
            `★ 已收入【随身灵异武具箱】并采集 5 点灵异媒介！（按 X -> 2.驭鬼武具 即可穿戴！）`,
          ],
          '灵异探宝'
        );
      }
    } else if (b.rewardKind === 'gold') {
      this.state.gold += b.amount ?? 500;
      this.state.spiritEssence += 4;
      this.runSay([`⛏ 发掘成功！发现了${b.label}（附赠灵异媒介 +4）`], '灵异探宝');
    }
  }

  private interactAhead(): void {
    const underfootTreasure = BURIED_TREASURES.find(
      (b) =>
        b.mapId === this.state.mapId &&
        !this.state.foundBuriedIds.includes(b.id) &&
        Math.abs(b.x - this.state.x) <= 1 &&
        Math.abs(b.y - this.state.y) <= 1
    );
    if (underfootTreasure && this.radarScan.pingTile) {
      this.excavateTreasure(underfootTreasure);
      return;
    }

    const map = MAPS[this.state.mapId];
    const dx = this.state.facing === 'left' ? -1 : this.state.facing === 'right' ? 1 : 0;
    const dy = this.state.facing === 'up' ? -1 : this.state.facing === 'down' ? 1 : 0;
    const tx = this.state.x + dx;
    const ty = this.state.y + dy;

    // 1. Warp Pad
    if (map.tiles[this.state.y]?.[this.state.x] === 'warp_pad' || map.tiles[ty]?.[tx] === 'warp_pad') {
      this.panels.open('teleport_gate');
      return;
    }

    // 2. NPCs
    for (const npc of map.npcs) {
      if (npc.visibleFlag) {
        const val = this.state.flags[npc.visibleFlag.flag];
        if (Boolean(val) !== npc.visibleFlag.equals) continue;
      }
      if ((npc.x === tx && npc.y === ty) || (npc.x === this.state.x && npc.y === this.state.y)) {
        this.triggerNpc(npc.id);
        return;
      }
    }

    // 3. Dungeon Boss Encounters!
    if (
      this.state.mapId === 'bunker_b1' &&
      !this.state.flags.tankAcquired &&
      Math.abs(tx - 18) <= 2 &&
      Math.abs(ty - 14) <= 2
    ) {
      this.scripts.run(STORY_SCRIPTS.bunkerTankEvent, this.state, this.scriptHooks);
      return;
    }

    if (
      this.state.mapId === 'furen_mall' &&
      !this.state.flags.furenCleared &&
      Math.abs(tx - 13) <= 2 &&
      Math.abs(ty - 4) <= 2
    ) {
      if (!this.state.flags.mallPowerOn) {
        this.runSay(
          ['三楼假人中庭一片漆黑，防暴卷帘门被断电锁死！请先前往东南侧配电室(19,14)拉合商场监控总闸！'],
          '福仁商场'
        );
      } else {
        this.scripts.run(STORY_SCRIPTS.furenMallBossEvent, this.state, this.scriptHooks);
      }
      return;
    }

    if (
      this.state.mapId === 'xiaoqiang_club' &&
      !this.state.flags.xiaoqiangDefeated &&
      Math.abs(tx - 13) <= 2 &&
      Math.abs(ty - 4) <= 2
    ) {
      this.scripts.run(STORY_SCRIPTS.xiaoqiangBossEvent, this.state, this.scriptHooks);
      return;
    }

    if (
      this.state.mapId === 'republic_mansion' &&
      !this.state.flags.zhaoConfronted &&
      Math.abs(tx - 13) <= 2 &&
      Math.abs(ty - 5) <= 2
    ) {
      this.scripts.run(STORY_SCRIPTS.zhaoKaimingBossEvent, this.state, this.scriptHooks);
      return;
    }

    if (
      this.state.mapId === 'wasteland' &&
      !this.state.flags.kronosDefeated &&
      Math.abs(tx - 23) <= 2 &&
      Math.abs(ty - 3) <= 2
    ) {
      this.scripts.run(STORY_SCRIPTS.kronosEncounter, this.state, this.scriptHooks);
      return;
    }

    // 4. Special Interactive Tiles
    const tile = map.tiles[ty]?.[tx];
    if (tile === 'altar_paper') {
      if (this.state.mapId === 'republic_mansion') {
        if (!this.state.flags.zhaoConfronted) {
          this.scripts.run(STORY_SCRIPTS.zhaoKaimingBossEvent, this.state, this.scriptHooks);
        } else {
          this.runSay(
            ['古老的民国铜镜已被黑布重新遮盖，梁上的断绳静静垂落——正是这场头七豪赌让你完成了三鬼平衡。'],
            '民国铜镜堂'
          );
        }
      } else {
        this.scripts.run(STORY_SCRIPTS.humanSkinPaper, this.state, this.scriptHooks);
      }
      return;
    }

    if (tile === 'coffin') {
      if (this.state.flags.coffinInspected) {
        this.runSay(['血色木棺已被黄金箔片封存，里面空无一物，维持着黄岗村微妙的灵异差额平衡。'], '黄岗村鬼棺');
      } else if (!this.state.flags.shrineWestSolved || !this.state.flags.shrineEastSolved) {
        this.runSay(
          [
            '⚠ 血色鬼棺周围弥漫着致命的“落单差额诅咒”，贸然开棺必死无疑！',
            '请从祠堂北门进入【黄岗村·荒废古村落】，先调查西侧(6,4)与东侧(21,4)两座【黑白遗像堂】校准鬼数差额！',
          ],
          '黄岗村鬼棺'
        );
      } else {
        this.scripts.run(STORY_SCRIPTS.huanggangCoffinEvent, this.state, this.scriptHooks);
      }
      return;
    }

    if (tile === 'vending') {
      if (this.state.gold < 15) {
        this.runSay(['总部黄金配给箱提示：投入 15 G 配额即可申领【白色鬼烛微光片】！（配额不足）']);
        return;
      }
      this.state.gold -= 15;
      addItem(this.state, 'cactus_soda', 1);
      if (Math.random() < 0.35) {
        addItem(this.state, 'at_grenade', 1);
        sound.sfx('heal');
        this.runSay([
          '投入 15 G 申领了一份【白色鬼烛微光片】！',
          '★ 咔哒！配给箱夹层掉出了一支应急封存的【红鬼烛灵异诱爆弹】！',
        ]);
      } else {
        sound.sfx('confirm');
        this.runSay(['咔哒！投入 15 G 申领了一份【白色鬼烛微光片】！']);
      }
      return;
    }

    if (tile === 'chest') {
      this.openChestAt(tx, ty);
      return;
    }

    if (tile === 'bollard') {
      this.runSay(['防车路障：室内灵异死域通道狭窄，请按 V 键下车徒步潜入！（返回大地图后按 V 可直接鬼域召回战车）']);
      return;
    }
  }

  private getChestFlagKey(mapId: MapId, x: number, y: number): string {
    return `chest_${mapId}_${x}_${y}`;
  }

  private isChestOpened(mapId: MapId, x: number, y: number): boolean {
    return Boolean(this.state.flags[this.getChestFlagKey(mapId, x, y)]);
  }

  private openChestAt(x: number, y: number): void {
    const key = this.getChestFlagKey(this.state.mapId, x, y);
    if (this.state.flags[key]) {
      this.showToast('这个黄金封存箱已经开启过了。');
      return;
    }
    this.state.flags[key] = true;
    sound.sfx('heal');

    // Curated Dungeon & Overworld Progression Loot!
    const loc = `${this.state.mapId}:${x},${y}`;
    switch (loc) {
      case 'wasteland:3,2': {
        const sePod = makeTankPart('se_storm4');
        const wolf = this.state.tanks[0];
        wolf.storage.push(sePod);
        if (wolf.unlocked && !wolf.se) {
          equipTankPart(wolf, sePod.uid);
          wolf.sp = getTankMaxSp(wolf);
        }
        this.state.spiritEssence += 6;
        this.runSay([
          '开启总部特勤空投箱：获得车载 S-E【红白鬼烛投射巢】与【灵异媒介 +6】！',
          wolf.unlocked ? `已自动安装至【${wolf.name}】车顶挂点！` : '已存入战车备件货仓！',
        ]);
        return;
      }
      case 'wasteland:40,2':
        this.state.gold += 1400;
        this.state.spiritEssence += 6;
        this.runSay(['开启特勤押运金箱：获得黄金配额 +1,400 G 与【灵异媒介 +6】！']);
        return;
      case 'wasteland:26,30':
        addItem(this.state, 'sp_plate', 2);
        addItem(this.state, 'med_pack', 2);
        this.runSay(['开启城南路政黄金补给箱：获得【高纯度黄金修补板 x2】与【鬼血镇静剂 x2】！']);
        return;
      case 'bunker_b1:5,9':
        addItem(this.state, 'at_grenade', 2);
        addItem(this.state, 'med_pack', 2);
        this.state.spiritEssence += 6;
        this.runSay(['开启七中白骨树封存箱：获得【红鬼烛诱爆弹 x2】、【鬼血镇静剂 x2】与【灵异媒介 +6】！']);
        return;
      case 'furen_mall:4,3':
        this.state.humanGearBag.push(HUMAN_EQUIPS.kevlar_vest);
        this.state.spiritEssence += 6;
        this.runSay(['开启商场安保金柜：获得防具【高纯度金丝防暴服】(已入武具箱) 与【灵异媒介 +6】！']);
        return;
      case 'furen_mall:21,3':
        this.state.gold += 750;
        addItem(this.state, 'at_grenade', 2);
        this.runSay(['开启商场珠宝金库：获得应急黄金 +750 G 与【红鬼烛诱爆弹 x2】！']);
        return;
      case 'huanggang_maze:4,10':
        addItem(this.state, 'sp_plate', 2);
        this.state.spiritEssence += 8;
        this.runSay(['开启古村西池封魔箱：获得【高纯度黄金修补板 x2】与【灵异媒介 +8】！']);
        return;
      case 'huanggang_maze:23,10':
        this.state.humanGearBag.push(HUMAN_EQUIPS.arc_hammer);
        this.state.gold += 600;
        this.runSay(['开启古村东池遗物箱：获得奇物【黄岗村·引魂白幡】(攻+64，已入武具箱) 与 +600 G！']);
        return;
      case 'xiaoqiang_club:5,2': {
        const vul = makeTankPart('sub_vulcan');
        const tk = getUnlockedTanks(this.state)[0] ?? this.state.tanks[0];
        tk.storage.push(vul);
        this.state.spiritEssence += 8;
        this.runSay([`开启俱乐部军火金柜：获得全体扫射副炮【敲门鬼音频扩音炮】(已入${tk.name}货仓) 与【灵异媒介 +8】！`]);
        return;
      }
      case 'xiaoqiang_club:20,2':
        this.state.gold += 1600;
        addItem(this.state, 'ammo_crate', 1);
        this.runSay(['撬开王小强私人金库：获得黑金配额 +1,600 G 与【总部特制黄金弹箱 x1】！']);
        return;
      case 'republic_mansion:13,12':
        this.state.humanGearBag.push(HUMAN_EQUIPS.shroud_cloak);
        this.state.spiritEssence += 8;
        this.runSay(['开启古宅偏厅樟木金匣：获得禁忌防具【民国古宅·百衲寿衣】(防+48，已入武具箱) 与【灵异媒介 +8】！']);
        return;
      case 'republic_mansion:9,3':
        this.state.humanGearBag.push(HUMAN_EQUIPS.ghost_eye_charm);
        this.state.spiritEssence += 10;
        this.runSay(['开启古宅西厢秘匣：获得灵异遗物【鬼眼血玉护符】与【灵异媒介 +10】！']);
        return;
      case 'republic_mansion:17,3':
        this.state.gold += 1800;
        addItem(this.state, 'med_pack', 3);
        this.runSay(['开启古宅东厢秘匣：获得民国袁大头金砖 +1,800 G 与【鬼血镇静剂 x3】！']);
        return;
      default:
        this.state.gold += 520;
        addItem(this.state, 'sp_plate', 1);
        this.state.spiritEssence += 5;
        this.runSay(['开启黄金封存补给箱：获得配额 +520 G、【高纯度黄金修补板 x1】与【灵异媒介 +5】！']);
    }
  }

  private triggerNpc(id: string): void {
    switch (id) {
      case 'hunter_clerk':
        this.panels.open('hunter_office', '刘小雨：“杨间，总部已录入4大高危悬赏，按 ←/→ 或 Q/E 可翻阅通缉令！”');
        break;
      case 'garage_jack':
        this.panels.open('garage', '黄金军械官：“黄金隔绝一切灵异！要补满黄金SP、购买火炮还是合成鬼烛？”');
        break;
      case 'chassis_master':
        this.panels.open('chassis_mod', '守祠黄伯：“黄岗村北门通往荒废古村落。出发前先来改造底盘穴位与涂装吧！”');
        break;
      case 'rental_dealer':
        this.panels.open('rental_tank', '引路人：“点燃这根引路香，第 3 台载具【契约·鬼出租车】就会替你撞鬼……”');
        break;
      case 'warp_operator':
        this.panels.open('teleport_gate');
        break;
      case 'doc_russell': {
        const hasDead = getActiveParty(this.state).some((m) => m.hp <= 0);
        for (const m of getActiveParty(this.state)) m.hp = m.maxHp;
        if (hasDead) {
          this.screenFlash = { color: 'rgba(220,35,55,0.75)', timer: 0.65 };
          sound.sfx('shock');
          this.runSay(
            [
              '🪞 覆盖黑布的【民国鬼镜】缓缓揭开——镜中伸出苍白的手，倒下的同伴在现实中重新睁开了双眼！',
              '看守人：“鬼镜复活已完成，但记住杨间立下的规矩——复活是禁忌，切勿深陷镜中！”',
            ],
            '民国鬼镜室'
          );
        } else {
          sound.sfx('heal');
          this.runSay(['黄金安全屋隔绝了外界一切诅咒，全队驭鬼者的厉鬼躁动已平息，生命值全满！'], '民国鬼镜室');
        }
        break;
      }
      case 'bartender':
        this.runSay(
          [
            '张显贵：“小杨啊，咱们老张家虽然都是没灵异力量的普通人，但打造黄金安全屋和提供经费绝不含糊！阿伟就在院子水池旁(11,8)，缺配额了随时找他拿！”',
          ],
          '张显贵'
        );
        break;
      case 'prof_wang_npc':
        if (this.state.flags.xiaoqiangDefeated && !this.state.flags.wangBrotherConfronted) {
          this.scripts.run(STORY_SCRIPTS.profWangAfterXiaoqiang, this.state, this.scriptHooks);
        } else if (!this.state.flags.wangBriefed) {
          this.scripts.run(STORY_SCRIPTS.profWangIntro, this.state, this.scriptHooks);
        } else {
          this.scripts.run(STORY_SCRIPTS.profWangNormal, this.state, this.scriptHooks);
        }
        break;
      case 'highway_scout':
        this.runSay(
          [
            '特勤警员：“报告杨队！东南(34,24)是大昌七中；正东(36,16)是福仁商场；西南(6,24)是小强俱乐部；西北通往黄岗村；东北(39,5)是民国古宅；正北(23,3)则是S级饿死鬼！”',
          ],
          '幸存特勤警员'
        );
        break;
      case 'shanshan_safe':
        if (!this.state.flags.shanshanGiftGiven) {
          this.state.flags.shanshanGiftGiven = true;
          this.state.spiritEssence += 8;
          addItem(this.state, 'med_pack', 2);
          sound.sfx('heal');
          this.runSay(
            [
              '王珊珊：“杨间，谢谢你把我从福仁商场救出来！这些是我帮你整理好的【鬼血镇静剂 x2】和采集到的【灵异媒介 +8】！”',
            ],
            '王珊珊'
          );
        } else {
          this.scripts.run(STORY_SCRIPTS.shanshanSafeHouse, this.state, this.scriptHooks);
        }
        break;
      case 'zhang_wei_npc':
        if (!this.state.flags.zwSponsor1) {
          this.scripts.run(STORY_SCRIPTS.zhangWeiSponsorAct1, this.state, this.scriptHooks);
        } else if (this.state.flags.coffinInspected && !this.state.flags.zwSponsor2) {
          this.scripts.run(STORY_SCRIPTS.zhangWeiSponsorAct3, this.state, this.scriptHooks);
        } else {
          this.scripts.run(STORY_SCRIPTS.zhangWeiDaily, this.state, this.scriptHooks);
        }
        break;
      case 'recruit_zhanghan_npc':
        this.scripts.run(STORY_SCRIPTS.recruitZhangHan, this.state, this.scriptHooks);
        break;
      case 'zhou_zheng_npc':
        this.scripts.run(STORY_SCRIPTS.zhouZhengClassroom, this.state, this.scriptHooks);
        break;
      case 'fang_jing_npc':
        this.scripts.run(STORY_SCRIPTS.fangJingEvent, this.state, this.scriptHooks);
        break;
      case 'furen_shanshan':
        this.scripts.run(STORY_SCRIPTS.furenShanshanTalk, this.state, this.scriptHooks);
        break;
      case 'mall_switch_npc':
        if (this.state.flags.mallPowerOn) {
          this.runSay(['福仁商场应急红光照明已合闸，北侧三楼中庭(13,4)的卷帘门已经打开！'], '配电总控台');
        } else {
          this.scripts.run(STORY_SCRIPTS.mallSwitchEvent, this.state, this.scriptHooks);
        }
        break;
      case 'yan_li_npc':
        this.scripts.run(STORY_SCRIPTS.yanLiEvent, this.state, this.scriptHooks);
        break;
      case 'mourning_west':
        if (this.state.flags.shrineWestSolved) {
          this.runSay(['西宅黑白遗像堂的活人与鬼差额已经校准完毕。'], '西宅遗像堂');
        } else {
          this.scripts.run(STORY_SCRIPTS.mourningWestEvent, this.state, this.scriptHooks);
        }
        break;
      case 'mourning_east':
        if (this.state.flags.shrineEastSolved) {
          this.runSay(['东宅黑白遗像堂的活人与鬼差额已经校准完毕。'], '东宅遗像堂');
        } else {
          this.scripts.run(STORY_SCRIPTS.mourningEastEvent, this.state, this.scriptHooks);
        }
        break;
      case 'ye_feng_npc':
        this.scripts.run(STORY_SCRIPTS.yeFengGateEvent, this.state, this.scriptHooks);
        break;
      case 'mansion_caretaker_note':
        this.scripts.run(STORY_SCRIPTS.mansionNoteEvent, this.state, this.scriptHooks);
        break;
    }
  }

  public launchBattle(
    enemyIds: string[],
    bgStyle: BattleBgId,
    after?: (res: BattleResult) => void
  ): void {
    this.mode = 'battle';
    this.panels.active = 'none';
    this.heldDirs.clear();
    if (enemyIds.includes('kronos_boss')) {
      this.triggerActCard('act5', '第 五 幕', '五秒计划 · 饿死鬼终局', 'S级青黑阴霾 · 千米棺材钉贯颅');
    }
    this.battle = new BattleScene(this.state, enemyIds, bgStyle, (res) => {
      this.battle = null;
      this.mode = 'explore';
      this.encounterGraceSteps = 10;
      if (res.outcome === 'defeat') {
        this.resetTransientState(true);
        this.encounterGraceSteps = 10;
        this.state.mapId = 'rust_anchor';
        this.state.x = 20;
        this.state.y = 4;
        this.renderX = 20;
        this.renderY = 4;
        this.state.fleetMounted = false;
        for (const m of getActiveParty(this.state)) m.hp = m.maxHp;
        this.screenFlash = { color: 'rgba(220,35,55,0.75)', timer: 0.65 };
        sound.sfx('shock');
        sound.playBgm('town');
        saveAutoSlot(this.state);
        this.runSay(
          [
            '🪞 冰冷的镜面泛起涟漪——你在观江安全屋【民国鬼镜室】前重新睁开了双眼！',
            '若灵异载具留在了城外，走出安全屋按 V 键即可通过鬼域远程召回，或找隔壁军械官补满黄金SP！',
          ],
          '鬼镜看守人'
        );
        return;
      }
      sound.playBgm(MAPS[this.state.mapId].bgm);
      if (after) after(res);
      if (res.outcome === 'victory') {
        saveAutoSlot(this.state);
      }
    });
  }

  private tryStep(dir: Direction): void {
    this.state.facing = dir;
    const map = MAPS[this.state.mapId];
    const nx = this.state.x + (dir === 'left' ? -1 : dir === 'right' ? 1 : 0);
    const ny = this.state.y + (dir === 'up' ? -1 : dir === 'down' ? 1 : 0);

    if (nx < 0 || ny < 0 || nx >= map.width || ny >= map.height) return;

    const portal = map.portals.find((p) => p.x === nx && p.y === ny);
    if (portal) {
      if (portal.humanOnly && this.state.fleetMounted) {
        this.showToast('室内死域入口狭窄，请按 V 键下车徒步潜入！');
        sound.sfx('cancel');
        return;
      }
      this.teleportTo(portal.toMap, portal.toX, portal.toY);
      if (MAPS[portal.toMap].isTown && !this.state.discoveredTowns.includes(portal.toMap)) {
        this.state.discoveredTowns.push(portal.toMap);
      }
      this.moveCooldown = 0.15;
      return;
    }

    const tile = map.tiles[ny][nx];
    if (!isTileWalkable(tile, this.state.fleetMounted)) {
      if (tile === 'bollard' && this.state.fleetMounted) {
        this.showToast('防车路障！按 V 键下车徒步通过。');
      }
      return;
    }

    for (const npc of map.npcs) {
      if (npc.visibleFlag) {
        const val = this.state.flags[npc.visibleFlag.flag];
        if (Boolean(val) !== npc.visibleFlag.equals) continue;
      }
      if (npc.x === nx && npc.y === ny) return;
    }

    // Proximity Boss Triggers across all 5 Dungeons!
    if (this.state.mapId === 'bunker_b1' && !this.state.flags.tankAcquired && Math.abs(nx - 18) <= 1 && Math.abs(ny - 14) <= 1) {
      this.interactAhead();
      return;
    }
    if (this.state.mapId === 'furen_mall' && !this.state.flags.furenCleared && Math.abs(nx - 13) <= 1 && Math.abs(ny - 4) <= 1) {
      this.interactAhead();
      return;
    }
    if (this.state.mapId === 'xiaoqiang_club' && !this.state.flags.rexRecruited && Math.abs(nx - 13) <= 2 && ny <= 16) {
      this.scripts.run(STORY_SCRIPTS.recruitZhangHan, this.state, this.scriptHooks);
      return;
    }
    if (this.state.mapId === 'xiaoqiang_club' && !this.state.flags.yeFengDefeated && Math.abs(nx - 13) <= 1 && ny === 10) {
      this.scripts.run(STORY_SCRIPTS.yeFengGateEvent, this.state, this.scriptHooks);
      return;
    }
    if (this.state.mapId === 'xiaoqiang_club' && !this.state.flags.xiaoqiangDefeated && Math.abs(nx - 13) <= 1 && Math.abs(ny - 4) <= 1) {
      this.interactAhead();
      return;
    }
    if (this.state.mapId === 'republic_mansion' && !this.state.flags.zhaoConfronted && Math.abs(nx - 13) <= 1 && Math.abs(ny - 5) <= 1) {
      this.interactAhead();
      return;
    }
    if (this.state.mapId === 'wasteland' && !this.state.flags.kronosDefeated && Math.abs(nx - 23) <= 1 && Math.abs(ny - 3) <= 1) {
      this.interactAhead();
      return;
    }

    this.trailHistory.unshift({ x: this.state.x, y: this.state.y, facing: dir });
    if (this.trailHistory.length > 8) this.trailHistory.length = 8;

    this.state.x = nx;
    this.state.y = ny;
    if (this.state.fleetMounted) {
      for (const t of getUnlockedTanks(this.state)) {
        t.mapId = this.state.mapId;
        t.x = nx;
        t.y = ny;
      }
    }
    this.state.stepCount++;
    this.moveCooldown = this.state.fleetMounted ? 0.115 : 0.135;

    if (this.encounterGraceSteps > 0) {
      this.encounterGraceSteps--;
    } else if (map.encounterRate > 0 && Math.random() < map.encounterRate) {
      const group = map.encounterPool[Math.floor(Math.random() * map.encounterPool.length)];
      this.screenFlash = { color: 'rgba(28, 210, 195, 0.55)', timer: 0.24 };
      this.launchBattle(group, map.battleBg);
    }
  }

  public update(dt: number): void {
    this.animTime += dt;
    if (this.mode === 'explore' || this.mode === 'battle') {
      this.state.playTimeSec += dt;
    }
    if (this.screenFlash.timer > 0) this.screenFlash.timer = Math.max(0, this.screenFlash.timer - dt);
    if (this.radarScan.timer > 0) this.radarScan.timer = Math.max(0, this.radarScan.timer - dt);
    if (this.bannerToast.timer > 0) this.bannerToast.timer = Math.max(0, this.bannerToast.timer - dt);

    if (this.actCard) {
      this.actCard.timer = Math.max(0, this.actCard.timer - dt);
      if (this.actCard.timer <= 0) this.actCard = null;
    }
    if (this.galleryReplay) {
      this.galleryReplay.elapsed += dt;
    }
    this.scripts.update(dt);

    for (const m of this.dustMotes) {
      m.x = (m.x + m.vx * dt + SCREEN_W) % SCREEN_W;
      m.y = (m.y + m.vy * dt + SCREEN_H) % SCREEN_H;
    }

    if (this.mode === 'battle' && this.battle) {
      this.battle.update(dt);
      return;
    }
    if (this.mode !== 'explore') return;

    const moveSpeed = this.state.fleetMounted ? 9.0 : 7.5;
    const dx = this.state.x - this.renderX;
    const dy = this.state.y - this.renderY;
    const dist = Math.hypot(dx, dy);
    if (dist > 2.5) {
      this.renderX = this.state.x;
      this.renderY = this.state.y;
    } else if (dist > 0.004) {
      const step = Math.min(dist, dt * moveSpeed);
      this.renderX += (dx / dist) * step;
      this.renderY += (dy / dist) * step;
      this.stepPhase = (this.stepPhase + dt * 4.2) % 1;
    } else {
      this.renderX = this.state.x;
      this.renderY = this.state.y;
      if (this.heldDirs.size === 0) this.stepPhase = 0;
    }

    if (this.panels.active === 'none' && !this.scripts.isActive) {
      if (this.moveCooldown > 0) {
        this.moveCooldown -= dt;
      } else if (this.heldDirs.size > 0) {
        const dirs = Array.from(this.heldDirs);
        this.tryStep(dirs[dirs.length - 1]);
      }
    }
  }

  public render(): void {
    const ctx = this.ctx;
    ctx.clearRect(0, 0, SCREEN_W, SCREEN_H);

    if (this.mode === 'title') {
      this.renderTitleScreen(ctx);
      return;
    }

    if (this.mode === 'cg_gallery') {
      if (this.galleryReplay) {
        renderFullScreenCgScene(
          ctx,
          this.galleryReplay.cgId,
          this.galleryReplay.elapsed,
          this.galleryReplay.lineIdx,
          undefined,
          true
        );
      } else {
        renderCgGalleryScreen(ctx, getUnlockedCgIds(this.state), this.galleryCursor, this.animTime);
      }
      return;
    }

    if (this.mode === 'battle' && this.battle) {
      this.battle.render(ctx);
      this.renderActCard(ctx);
      return;
    }

    // If a Full-Screen Story CG is active in ScriptRunner, render it full-canvas!
    const curCmd = this.scripts.current;
    if (curCmd?.op === 'cg') {
      renderFullScreenCgScene(
        ctx,
        curCmd.cgId,
        this.scripts.currentCgElapsed,
        this.scripts.currentCgLineIdx,
        curCmd.lines,
        false
      );
      return;
    }

    this.renderWorldMap(ctx);
    this.renderTopFieldHud(ctx);
    if (this.showMinimap && this.panels.active === 'none' && !this.scripts.isActive && this.bannerToast.timer <= 0) {
      this.renderMinimap(ctx);
    }

    if (this.screenFlash.timer > 0) {
      ctx.fillStyle = this.screenFlash.color;
      ctx.fillRect(0, 0, SCREEN_W, SCREEN_H);
    }

    if (this.panels.active !== 'none') {
      this.panels.render(ctx, this.state);
    }

    if (this.scripts.isActive) {
      this.renderScriptOverlay(ctx);
    } else if (this.bannerToast.timer > 0 && this.panels.active === 'none') {
      drawWindow(ctx, 130, 474, 700, 48, 'gold');
      ctx.font = 'bold 14px "Microsoft YaHei", sans-serif';
      ctx.fillStyle = '#fff5cc';
      ctx.fillText(fitTextPx(ctx, this.bannerToast.text, 652), 154, 503);
    }
    this.renderActCard(ctx);
  }

  private renderActCard(ctx: CanvasRenderingContext2D): void {
    if (!this.actCard) return;
    const { act, title, sub, timer, maxTimer } = this.actCard;
    const elapsed = maxTimer - timer;
    const alpha =
      elapsed < 0.35
        ? elapsed / 0.35
        : timer < 0.55
          ? timer / 0.55
          : 1;
    ctx.save();
    ctx.globalAlpha = Math.max(0, Math.min(1, alpha));
    ctx.fillStyle = 'rgba(6, 5, 10, 0.84)';
    ctx.fillRect(0, 168, SCREEN_W, 138);
    ctx.fillStyle = '#c41e3a';
    ctx.fillRect(0, 168, SCREEN_W, 2);
    ctx.fillRect(0, 304, SCREEN_W, 2);

    ctx.textAlign = 'center';
    ctx.font = 'bold 14px "Microsoft YaHei", sans-serif';
    ctx.fillStyle = '#ff4b62';
    ctx.fillText(`—  ${act}  —`, SCREEN_W / 2, 202);

    ctx.font = 'bold 30px "Microsoft YaHei", sans-serif';
    ctx.fillStyle = '#f6efe4';
    ctx.fillText(title, SCREEN_W / 2, 246);

    ctx.font = '14px "Microsoft YaHei", sans-serif';
    ctx.fillStyle = '#b9b4c4';
    ctx.fillText(sub, SCREEN_W / 2, 280);
    ctx.restore();
  }

  private renderScriptOverlay(ctx: CanvasRenderingContext2D): void {
    const cur = this.scripts.current;
    if (!cur) return;

    if (cur.op === 'say') {
      drawWindow(ctx, 44, 386, 872, 138, 'blue');
      let textX = 76;
      let maxW = 804;

      if (cur.portrait) {
        const img = getAssetImage(cur.portrait);
        if (img) {
          drawWindow(ctx, 64, 344, 118, 162, 'gold');
          ctx.save();
          ctx.beginPath();
          ctx.rect(68, 348, 110, 154);
          ctx.clip();
          ctx.imageSmoothingEnabled = false;
          const fitScale = Math.min(102 / img.width, 142 / img.height);
          const dw = Math.round(img.width * fitScale);
          const dh = Math.round(img.height * fitScale);
          const dx = Math.round(68 + (110 - dw) / 2);
          const dy = Math.round(348 + (154 - dh) / 2);
          ctx.drawImage(img, dx, dy, dw, dh);
          ctx.restore();
          textX = 202;
          maxW = 678;
        }
      }

      if (cur.speaker) {
        ctx.font = 'bold 15px "Microsoft YaHei", sans-serif';
        ctx.fillStyle = '#ffd875';
        ctx.fillText(`【${cur.speaker}】`, textX, 416);
      }

      ctx.font = '16px "Microsoft YaHei", sans-serif';
      ctx.fillStyle = '#f5f0e4';
      const lines = wrapLinesPx(ctx, cur.text, maxW);
      lines.slice(0, 3).forEach((ln, i) => {
        ctx.fillText(ln, textX, (cur.speaker ? 444 : 430) + i * 26);
      });

      if (Math.floor(this.animTime * 3) % 2 === 0) {
        ctx.fillStyle = '#ffe275';
        ctx.fillText('▼', 884, 508);
      }
    } else if (cur.op === 'choice') {
      const boxH = Math.max(200, 96 + cur.options.length * 42);
      drawWindow(ctx, 140, 200, 680, boxH, 'gold');
      ctx.font = 'bold 16px "Microsoft YaHei", sans-serif';
      ctx.fillStyle = '#ffd875';
      ctx.fillText(fitTextPx(ctx, cur.prompt, 624), 168, 238);

      ctx.font = '14px "Microsoft YaHei", sans-serif';
      cur.options.forEach((opt, i) => {
        const sel = i === this.scripts.selectedOption;
        if (sel) {
          ctx.fillStyle = 'rgba(255, 216, 117, 0.16)';
          ctx.fillRect(162, 262 + i * 42, 636, 32);
        }
        ctx.fillStyle = sel ? '#fff6b3' : '#dcd6c8';
        ctx.fillText(fitTextPx(ctx, `${sel ? '▶ ' : '   '}${opt.label}`, 618), 172, 283 + i * 42);
      });
    }
  }

  private renderWorldMap(ctx: CanvasRenderingContext2D): void {
    const map = MAPS[this.state.mapId];
    const S = TILE_SIZE;
    const mapPxW = map.width * S;
    const mapPxH = map.height * S;

    const camX =
      mapPxW <= SCREEN_W
        ? Math.round((mapPxW - SCREEN_W) / 2)
        : Math.round(Math.max(0, Math.min(mapPxW - SCREEN_W, this.renderX * S - SCREEN_W / 2 + S / 2)));
    const camY =
      mapPxH <= SCREEN_H
        ? Math.round((mapPxH - SCREEN_H) / 2)
        : Math.round(Math.max(0, Math.min(mapPxH - SCREEN_H, this.renderY * S - SCREEN_H / 2 + S / 2)));

    ctx.fillStyle = '#0d0e16';
    ctx.fillRect(0, 0, SCREEN_W, SCREEN_H);

    const startCol = Math.max(0, Math.floor(camX / S));
    const endCol = Math.min(map.width - 1, Math.ceil((camX + SCREEN_W) / S));
    const startRow = Math.max(0, Math.floor(camY / S));
    const endRow = Math.min(map.height - 1, Math.ceil((camY + SCREEN_H) / S));
    const indoorBunker =
      this.state.mapId === 'bunker_b1' ||
      this.state.mapId === 'furen_mall' ||
      this.state.mapId === 'xiaoqiang_club';

    ctx.imageSmoothingEnabled = false;
    for (let gy = startRow; gy <= endRow; gy++) {
      for (let gx = startCol; gx <= endCol; gx++) {
        const opened = map.tiles[gy][gx] === 'chest' && this.isChestOpened(this.state.mapId, gx, gy);
        drawMapTile(ctx, map.tiles[gy][gx], gx * S - camX, gy * S - camY, gx, gy, this.animTime, opened, indoorBunker);
      }
    }

    if (this.radarScan.timer > 0) {
      const prog = 1 - this.radarScan.timer / 1.4;
      const cx = this.state.x * S - camX + S / 2;
      const cy = this.state.y * S - camY + S / 2;
      ctx.save();
      ctx.strokeStyle = `rgba(93, 242, 155, ${1 - prog})`;
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.arc(cx, cy, prog * 280, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
    }
    if (this.radarScan.pingTile) {
      const bx = this.radarScan.pingTile.x * S - camX + S / 2;
      const by = this.radarScan.pingTile.y * S - camY + S / 2;
      const blink = 0.5 + 0.5 * Math.sin(this.animTime * 10);
      ctx.save();
      ctx.strokeStyle = `rgba(255, 226, 102, ${blink})`;
      ctx.lineWidth = 2.5;
      ctx.strokeRect(bx - 16, by - 16, 32, 32);
      ctx.fillStyle = '#ffe266';
      ctx.font = 'bold 13px sans-serif';
      ctx.fillText('★埋藏反应', bx - 30, by - 20);
      ctx.restore();
    }

    // Building Signs
    ctx.font = 'bold 12px "Microsoft YaHei", sans-serif';
    for (const s of map.signs) {
      const sx = s.x * S - camX + S / 2;
      const sy = s.y * S - camY + 24;

      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      const glow = ctx.createRadialGradient(sx, sy, 4, sx, sy, 56);
      glow.addColorStop(0, s.glowColor + '55');
      glow.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.fillStyle = glow;
      ctx.fillRect(sx - 56, sy - 56, 112, 112);
      ctx.restore();

      const tw = ctx.measureText(s.label).width;
      ctx.fillStyle = 'rgba(16, 18, 28, 0.9)';
      ctx.fillRect(sx - tw / 2 - 7, sy - 13, tw + 14, 19);
      ctx.strokeStyle = s.glowColor;
      ctx.lineWidth = 1;
      ctx.strokeRect(sx - tw / 2 - 7, sy - 13, tw + 14, 19);
      ctx.fillStyle = '#fff5d6';
      ctx.fillText(s.label, sx - tw / 2, sy + 1);
    }

    // Overworld Boss Silhouettes across all 5 Dungeons!
    if (this.state.mapId === 'bunker_b1' && !this.state.flags.tankAcquired) {
      drawTankTopDown(ctx, 19 * S - camX, 14 * S - camY, 'up', 0, 'azure_wolf');
      drawEnemySprite(ctx, 'bunker_guardian', 17 * S - camX - 10, 12 * S - camY + 8, this.animTime, false, 0.70);
    } else if (this.state.mapId === 'furen_mall' && !this.state.flags.furenCleared) {
      drawEnemySprite(ctx, 'headless_fiend', 12 * S - camX, 2 * S - camY + 8, this.animTime, false, 0.72);
    } else if (this.state.mapId === 'xiaoqiang_club' && !this.state.flags.xiaoqiangDefeated) {
      drawEnemySprite(ctx, 'wang_xiaoqiang', 12 * S - camX, 2 * S - camY + 10, this.animTime, false, 0.72);
    } else if (this.state.mapId === 'republic_mansion' && !this.state.flags.zhaoConfronted) {
      drawEnemySprite(ctx, 'zhao_kaiming', 12 * S - camX - 6, 3 * S - camY + 6, this.animTime, false, 0.70);
    } else if (this.state.mapId === 'wasteland' && !this.state.flags.kronosDefeated) {
      drawEnemySprite(ctx, 'kronos_boss', 21 * S - camX + 6, 1 * S - camY + 6, this.animTime, false, 0.65);
    }

    if (!this.state.fleetMounted) {
      getUnlockedTanks(this.state).forEach((t, idx) => {
        if (t.mapId === this.state.mapId) {
          drawTankTopDown(
            ctx,
            (t.x + idx) * S - camX,
            t.y * S - camY,
            'down',
            0,
            t.visualId,
            t.paintId
          );
        }
      });
    }

    for (const npc of map.npcs) {
      if (npc.visibleFlag) {
        const val = this.state.flags[npc.visibleFlag.flag];
        if (Boolean(val) !== npc.visibleFlag.equals) continue;
      }
      drawOverworldActor(ctx, npc.sprite, npc.x * S - camX, npc.y * S - camY, 'down', 0);
    }

    const px = this.renderX * S - camX;
    const py = this.renderY * S - camY;
    const moveFrac = 1 - Math.min(1, Math.hypot(this.state.x - this.renderX, this.state.y - this.renderY));

    const getBreadcrumbScreenPos = (rank: number): { x: number; y: number; facing: Direction } => {
      const curCrumb = this.trailHistory[rank - 1];
      const prevCrumb = this.trailHistory[rank];
      if (!curCrumb) {
        const dist = rank * 28;
        return {
          x: this.state.facing === 'left' ? px + dist : this.state.facing === 'right' ? px - dist : px,
          y: this.state.facing === 'up' ? py + dist : this.state.facing === 'down' ? py - dist : py,
          facing: this.state.facing,
        };
      }
      if (!prevCrumb) {
        return { x: curCrumb.x * S - camX, y: curCrumb.y * S - camY, facing: curCrumb.facing };
      }
      const ix = prevCrumb.x + (curCrumb.x - prevCrumb.x) * moveFrac;
      const iy = prevCrumb.y + (curCrumb.y - prevCrumb.y) * moveFrac;
      return { x: ix * S - camX, y: iy * S - camY, facing: curCrumb.facing };
    };

    if (this.state.fleetMounted) {
      const unlocked = getUnlockedTanks(this.state);
      for (let i = unlocked.length - 1; i >= 1; i--) {
        const bp = getBreadcrumbScreenPos(i);
        drawTankTopDown(ctx, bp.x, bp.y, bp.facing, this.stepPhase, unlocked[i].visualId, unlocked[i].paintId);
      }
      if (unlocked[0]) {
        drawTankTopDown(ctx, px, py, this.state.facing, this.stepPhase, unlocked[0].visualId, unlocked[0].paintId);
      }
      if (this.state.flags.boltRecruited) {
        const dogBp = getBreadcrumbScreenPos(unlocked.length);
        drawOverworldActor(ctx, 'bolt', dogBp.x, dogBp.y + 2, dogBp.facing, this.stepPhase);
      }
    } else {
      const followers = getActiveParty(this.state).slice(1);
      for (let i = followers.length - 1; i >= 0; i--) {
        const bp = getBreadcrumbScreenPos(i + 1);
        drawOverworldActor(ctx, followers[i].id, bp.x, bp.y, bp.facing, this.stepPhase);
      }
      drawOverworldActor(ctx, 'kain', px, py, this.state.facing, this.stepPhase);
    }

    ctx.save();
    const light = ctx.createLinearGradient(0, 0, SCREEN_W, SCREEN_H);
    if (indoorBunker) {
      light.addColorStop(0, 'rgba(210, 35, 50, 0.12)');
      light.addColorStop(1, 'rgba(10, 14, 24, 0.28)');
    } else if (map.battleBg === 'mansion' && !map.isTown) {
      light.addColorStop(0, 'rgba(180, 48, 62, 0.12)');
      light.addColorStop(1, 'rgba(14, 28, 34, 0.28)');
    } else if (this.state.mapId === 'wasteland') {
      light.addColorStop(0, 'rgba(28, 168, 158, 0.14)');
      light.addColorStop(1, 'rgba(12, 24, 34, 0.28)');
    } else {
      light.addColorStop(0, 'rgba(255, 210, 110, 0.09)');
      light.addColorStop(1, 'rgba(24, 20, 32, 0.18)');
    }
    ctx.fillStyle = light;
    ctx.fillRect(0, 0, SCREEN_W, SCREEN_H);

    ctx.fillStyle =
      this.state.mapId === 'wasteland'
        ? 'rgba(110, 235, 215, 0.26)'
        : indoorBunker
          ? 'rgba(255, 85, 95, 0.28)'
          : 'rgba(255, 224, 140, 0.24)';
    for (const m of this.dustMotes) {
      ctx.fillRect(Math.round(m.x), Math.round(m.y), m.sz, m.sz);
    }
    ctx.restore();
  }

  private renderTopFieldHud(ctx: CanvasRenderingContext2D): void {
    drawWindow(ctx, 16, 12, 928, 42, 'blue');
    ctx.font = 'bold 14px "Microsoft YaHei", sans-serif';
    ctx.fillStyle = '#ffd875';
    ctx.fillText(`📍 ${MAPS[this.state.mapId].name}`, 32, 38);

    const unlocked = getUnlockedTanks(this.state);
    ctx.fillStyle = '#9ad8ff';
    const statusStr =
      unlocked.length > 0
        ? this.state.fleetMounted
          ? `【战车舰队 (${unlocked.length}台) · M探测】`
          : `【徒步 · V乘车(${unlocked.length}台) · M探测】`
        : '【徒步探索 · 按M启动灵异雷达】';
    ctx.fillText(statusStr, 338, 38);

    ctx.fillStyle = '#5df29b';
    ctx.fillText(`配额:${this.state.gold}G`, 648, 38);
    ctx.fillStyle = '#ff9cf5';
    ctx.fillText(`媒介:${this.state.spiritEssence}`, 758, 38);
    ctx.fillStyle = '#dcd6c8';
    ctx.fillText('菜单(X)', 856, 38);

    // Live 5-Act Mystery Revival Campaign Objective Pill + CG Gallery Pill
    if (this.panels.active === 'none' && !this.scripts.isActive) {
      const objText = this.getCurrentObjective();
      ctx.save();
      ctx.fillStyle = 'rgba(12, 16, 26, 0.84)';
      ctx.fillRect(18, 58, 638, 24);
      ctx.strokeStyle = 'rgba(218, 168, 64, 0.65)';
      ctx.lineWidth = 1;
      ctx.strokeRect(18, 58, 638, 24);
      ctx.font = '12px "Microsoft YaHei", sans-serif';
      ctx.fillStyle = '#ffe89c';
      ctx.fillText(fitTextPx(ctx, `🎯 ${objText}`, 620), 28, 74);

      const cgCount = getUnlockedCgIds(this.state).length;
      ctx.fillStyle = 'rgba(28, 20, 34, 0.86)';
      ctx.fillRect(664, 58, 102, 24);
      ctx.strokeStyle = 'rgba(255, 112, 138, 0.65)';
      ctx.strokeRect(664, 58, 102, 24);
      ctx.fillStyle = '#ffc2cf';
      ctx.fillText(`🎞 CG:${cgCount}/8(G)`, 673, 74);
      ctx.restore();
    }
  }

  private getCurrentObjective(): string {
    const f = this.state.flags;
    if (!f.tankAcquired) {
      const sub = f.zwSponsor1 ? '' : '（出发前可找院子里张伟领应急经费，或查人皮纸线索）';
      return `第1幕①[孤狼]：杨间独自出南门前往东南【大昌七中(34,24)】，夺回1号黄金战车${sub}`;
    }
    if (!f.furenCleared) {
      return '第1幕②[孤狼]：独自潜入城东【福仁商场(36,16)】，拉合总闸、镇压【换头鬼主】救王珊珊';
    }
    if (!f.coffinInspected) {
      return '第2幕①[孤狼]：驾车赴西北【黄岗古村】，校准东西遗像堂差额，开启鬼棺救出失踪刑警【冯全】！';
    }
    if (!this.state.foundBuriedIds.includes('buried_bison_tank')) {
      return '第2幕②：前往市郊池塘(10,19)按M发掘【4444灵异公交】（回观江找阿伟可领赞助经费）';
    }
    if (!f.xiaoqiangDefeated) {
      return '第3幕：突入城西南【小强俱乐部(6,24)】收服刺青驭鬼者【张韩】，合力击溃【不死王小强】！';
    }
    if (!f.zhaoConfronted) {
      return '第4幕：前往城东北【民国古宅(39,5)】讨伐【赵开明】，完成头七复活并唤醒【死机无头鬼影】！';
    }
    if (!this.state.foundBuriedIds.includes('buried_crimson_gun')) {
      return '决战准备：前往东北古宅外废墟(41,11)按 M 键发掘决战兵器【五秒计划·棺材钉巨炮】';
    }
    if (!f.kronosDefeated) {
      return '第5幕终局：杨间+张韩+死机无头鬼影(3员集结)，北上死城核心(23,3)以纯金封魔+棺材钉关押【S级·饿死鬼】！';
    }
    const unclaimed = this.state.bounties.some((b) => b.defeated && !b.claimed);
    if (unclaimed) {
      return '凯旋：返回观江安全屋找接线员【刘小雨】一键结算全部高危通缉悬赏金！';
    }
    return '第一卷五幕长篇【大昌市档案】已完美通关！按 G 键可在【CG 档案馆】鉴赏全部 8 张名场面';
  }

  private renderMinimap(ctx: CanvasRenderingContext2D): void {
    const map = MAPS[this.state.mapId];
    const boxX = 776;
    const boxY = 386;
    const boxW = 168;
    const boxH = 140;

    ctx.save();
    ctx.fillStyle = 'rgba(10, 14, 22, 0.86)';
    ctx.fillRect(boxX, boxY, boxW, boxH);
    ctx.strokeStyle = '#cfa036';
    ctx.lineWidth = 1.5;
    ctx.strokeRect(boxX, boxY, boxW, boxH);

    ctx.font = 'bold 11px "Microsoft YaHei", sans-serif';
    ctx.fillStyle = '#ffd875';
    ctx.fillText(`灵异雷达 (${this.state.x},${this.state.y})`, boxX + 8, boxY + 15);
    ctx.fillStyle = '#8fa0bd';
    ctx.font = '10px monospace';
    ctx.fillText('[Tab]', boxX + 132, boxY + 15);

    const padX = boxX + 8;
    const padY = boxY + 22;
    const availW = boxW - 16;
    const availH = boxH - 28;
    const cell = Math.max(2, Math.min(Math.floor(availW / map.width), Math.floor(availH / map.height)));
    const ox = padX + Math.floor((availW - map.width * cell) / 2);
    const oy = padY + Math.floor((availH - map.height * cell) / 2);

    for (let y = 0; y < map.height; y++) {
      for (let x = 0; x < map.width; x++) {
        const t = map.tiles[y][x];
        ctx.fillStyle =
          t === 'rock' || t === 'wall' ? '#2c3547' :
          t === 'road' || t === 'gate' ? '#566178' :
          t === 'water' ? '#1e526b' :
          t === 'roof_red' ? '#8f2930' :
          t === 'roof_blue' ? '#8f7026' :
          t === 'warp_pad' ? '#ff3848' :
          t === 'chest' || t === 'altar_paper' || t === 'coffin' ? '#e8b948' :
          '#18242b';
        ctx.fillRect(ox + x * cell, oy + y * cell, cell, cell);
      }
    }

    ctx.fillStyle = '#5ce6ff';
    for (const p of map.portals) {
      ctx.fillRect(ox + p.x * cell, oy + p.y * cell, Math.max(2, cell), Math.max(2, cell));
    }

    ctx.fillStyle = '#ffe278';
    for (const npc of map.npcs) {
      if (npc.visibleFlag && Boolean(this.state.flags[npc.visibleFlag.flag]) !== npc.visibleFlag.equals) continue;
      ctx.fillRect(ox + npc.x * cell, oy + npc.y * cell, Math.max(2, cell), Math.max(2, cell));
    }

    // Buried treasures radar blips on current map!
    for (const b of BURIED_TREASURES) {
      if (b.mapId === this.state.mapId && !this.state.foundBuriedIds.includes(b.id)) {
        ctx.fillStyle = Math.floor(this.animTime * 4) % 2 === 0 ? '#ffd857' : '#8a6820';
        ctx.fillRect(ox + b.x * cell, oy + b.y * cell, Math.max(3, cell), Math.max(3, cell));
      }
    }

    // Red Boss Blip on Minimap!
    ctx.fillStyle = '#ff2e44';
    if (this.state.mapId === 'wasteland' && !this.state.flags.kronosDefeated) {
      ctx.fillRect(ox + 23 * cell - 1, oy + 2 * cell - 1, Math.max(4, cell + 2), Math.max(4, cell + 2));
    } else if (this.state.mapId === 'bunker_b1' && !this.state.flags.tankAcquired) {
      ctx.fillRect(ox + 18 * cell, oy + 14 * cell, Math.max(4, cell + 1), Math.max(4, cell + 1));
    } else if (this.state.mapId === 'furen_mall' && !this.state.flags.furenCleared) {
      ctx.fillRect(ox + 13 * cell, oy + 3 * cell, Math.max(4, cell + 1), Math.max(4, cell + 1));
    } else if (this.state.mapId === 'xiaoqiang_club' && !this.state.flags.xiaoqiangDefeated) {
      ctx.fillRect(ox + 13 * cell, oy + 3 * cell, Math.max(4, cell + 1), Math.max(4, cell + 1));
    } else if (this.state.mapId === 'republic_mansion' && !this.state.flags.zhaoConfronted) {
      ctx.fillRect(ox + 13 * cell, oy + 4 * cell, Math.max(4, cell + 1), Math.max(4, cell + 1));
    }

    ctx.fillStyle = Math.floor(this.animTime * 6) % 2 === 0 ? '#5df29b' : '#ffffff';
    ctx.fillRect(ox + this.state.x * cell - 1, oy + this.state.y * cell - 1, Math.max(3, cell + 1), Math.max(3, cell + 1));
    ctx.restore();
  }

  private renderTitleScreen(ctx: CanvasRenderingContext2D): void {
    const bg = getAssetImage('bg_desert');
    if (bg) {
      ctx.imageSmoothingEnabled = false;
      ctx.drawImage(bg, 0, 0, SCREEN_W, SCREEN_H);
    } else {
      ctx.fillStyle = '#1b1420';
      ctx.fillRect(0, 0, SCREEN_W, SCREEN_H);
    }

    const shade = ctx.createLinearGradient(0, 240, 0, SCREEN_H);
    shade.addColorStop(0, 'rgba(10, 10, 18, 0)');
    shade.addColorStop(1, 'rgba(10, 10, 18, 0.90)');
    ctx.fillStyle = shade;
    ctx.fillRect(0, 240, SCREEN_W, 300);

    const [wolf, bison] = this.titleDemoTanks;
    drawTankSideView(ctx, bison, 742, 258, this.animTime, 0, false, 0.72);
    drawTankSideView(ctx, wolf, 558, 282, this.animTime, 0, false, 0.82);
    drawBattlePartyMember(ctx, 'kain', 392, 298, this.animTime, 'idle', 0.86);
    drawBattlePartyMember(ctx, 'rex', 252, 302, this.animTime, 'idle', 0.84);
    drawBattlePartyMember(ctx, 'bolt', 136, 308, this.animTime, 'idle', 0.82);

    drawWindow(ctx, 156, 30, 648, 148, 'rust');
    ctx.font = 'bold 36px "Microsoft YaHei", sans-serif';
    ctx.fillStyle = '#140e14';
    ctx.fillText(STORY.gameTitle, 275, 86);
    ctx.fillStyle = '#ffd875';
    ctx.fillText(STORY.gameTitle, 272, 83);

    ctx.font = 'bold 12px monospace';
    ctx.fillStyle = '#9ad8ff';
    ctx.fillText(`${STORY.subTitle}  ·  CHAPTER I COMPLETE EDITION`, 226, 114);

    ctx.font = '13px "Microsoft YaHei", sans-serif';
    ctx.fillStyle = '#ece4d4';
    ctx.fillText('原著前300章五幕长篇  ·  8图5大副本  ·  8张全屏动态CG  ·  3车舰队重装改装', 216, 148);

    const autoSummary = getAutoSaveSummary();
    const hasSave = Boolean(autoSummary) || listSaveSlots().some((s) => s.exists);
    const cgCount = getUnlockedCgIds(this.state).length;
    drawWindow(ctx, 290, 408, 380, 120, 'blue');
    ctx.font = 'bold 15px "Microsoft YaHei", sans-serif';
    const continueLabel = autoSummary
      ? `▶ 继续游戏 (自动存档 · ${autoSummary.mapName})`
      : hasSave
        ? '▶ 读取存档 (继续驭鬼征途)'
        : '▶ 读取存档 (暂无本地记录)';
    const opts = [
      '▶ 踏入大昌市 (开启五幕长篇档案)',
      fitTextPx(ctx, continueLabel, 344),
      `▶ 灵异 CG 档案馆 (已收录 ${cgCount} / ${CG_ARCHIVE.length})`,
    ];
    opts.forEach((label, idx) => {
      const sel = this.titleCursor === idx;
      if (sel) {
        ctx.fillStyle = 'rgba(255, 226, 117, 0.14)';
        ctx.fillRect(306, 420 + idx * 33, 348, 27);
      }
      ctx.fillStyle = sel ? '#fff59e' : idx === 2 ? '#ffc2cf' : '#9aa6bf';
      ctx.fillText(sel ? label : '   ' + label.slice(2), 318, 439 + idx * 33);
    });
  }
}

const canvas = document.getElementById('game-canvas') as HTMLCanvasElement;
const game = new IronEchoesGame(canvas);

const devStudio = initDevStudio({
  getState: () => game.getState(),
  setState: (st) => game.setState(st),
  teleport: (mapId, x, y) => game.teleportTo(mapId, x, y),
  startSandboxBattle: (enemies, bg) => game.launchBattle(enemies, bg),
  notify: (msg) => {
    sound.sfx('confirm');
    (game as unknown as { showToast: (m: string) => void }).showToast(msg);
  },
});

document.getElementById('btn-cg-gallery')?.addEventListener('click', () => {
  sound.unlock();
  game.openCgGallery();
});

let lastTs = performance.now();
function loop(now: number): void {
  const dt = Math.min(0.05, (now - lastTs) / 1000);
  lastTs = now;
  game.update(dt);
  game.render();
  requestAnimationFrame(loop);
}
requestAnimationFrame(loop);

const crtBtn = document.getElementById('btn-crt')!;
const crtOverlay = document.getElementById('crt-overlay')!;
crtBtn.addEventListener('click', () => {
  const off = crtOverlay.classList.toggle('off');
  crtBtn.classList.toggle('active', !off);
  crtBtn.textContent = off ? 'CRT 滤镜: 关' : 'CRT 滤镜: 开';
});

const muteBtn = document.getElementById('btn-mute')!;
muteBtn.addEventListener('click', () => {
  sound.unlock();
  const muted = sound.toggleMute();
  muteBtn.textContent = muted ? '音源: 静音' : '音源: 开启';
});

const helpModal = document.getElementById('mod-guide')!;
document.getElementById('btn-help')!.addEventListener('click', () => {
  helpModal.classList.remove('hidden');
});
document.getElementById('btn-close-help')!.addEventListener('click', () => {
  helpModal.classList.add('hidden');
});
