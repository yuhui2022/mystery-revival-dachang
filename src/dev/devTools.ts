// F2 Built-in Visual Modding, Hardpoint Calibrator, Custom Tank Naming & 5-Act Battle Sandbox Studio

import { SPRITE_MANIFEST, TANK_VISUAL_MANIFEST } from '../data/assetManifest.ts';
import { HUMAN_EQUIPS, makeTankPart } from '../data/catalog.ts';
import { exportSaveJson, parseImportedSaveJson, unlockAllCgsGlobal } from '../engine/saveManager.ts';
import { registerExternalSprite, setShowAnchorGizmos } from '../gfx/sprites.ts';
import { equipTankPart, getTankMaxSp, unlockAndAssignTank } from '../state/gameState.ts';
import type { BattleBgId, GameState, MapId } from '../types.ts';
import { MAPS } from '../world/maps.ts';

export interface DevStudioBridge {
  getState: () => GameState;
  setState: (st: GameState) => void;
  teleport: (mapId: MapId, x: number, y: number) => void;
  startSandboxBattle: (enemies: string[], bg: BattleBgId) => void;
  notify: (msg: string) => void;
}

export function initDevStudio(bridge: DevStudioBridge): { toggle: () => void } {
  const drawer = document.getElementById('dev-drawer')!;
  const toggleBtn = document.getElementById('btn-dev')!;
  const closeBtn = document.getElementById('btn-close-dev')!;

  const toggle = () => {
    const hidden = drawer.classList.toggle('hidden');
    toggleBtn.classList.toggle('active', !hidden);
    if (!hidden) refreshAnchorInputs();
  };

  toggleBtn.addEventListener('click', toggle);
  closeBtn.addEventListener('click', toggle);

  // 1. Populate Sprite Manifest Selector + Drag-and-Drop / File Picker Hot-Swap!
  const spriteSelect = document.getElementById('dev-sprite-id') as HTMLSelectElement;
  for (const id of Object.keys(SPRITE_MANIFEST)) {
    const opt = document.createElement('option');
    opt.value = id;
    opt.textContent = id;
    spriteSelect.appendChild(opt);
  }

  const colsInput = document.getElementById('dev-sheet-cols') as HTMLInputElement;
  const rowsInput = document.getElementById('dev-sheet-rows') as HTMLInputElement;
  const fileInput = document.getElementById('dev-sprite-file') as HTMLInputElement;
  const dropZone = document.getElementById('dev-drop-zone')!;

  const applyLocalFile = (file: File) => {
    const id = spriteSelect.value;
    const cols = Math.max(1, Number(colsInput.value) || 1);
    const rows = Math.max(1, Number(rowsInput.value) || 1);
    const url = URL.createObjectURL(file);
    registerExternalSprite(id, url, cols, rows);
    bridge.notify(`已热替换贴图 [${id}] <- ${file.name} (${cols}x${rows})`);
  };

  fileInput.addEventListener('change', () => {
    if (fileInput.files?.[0]) applyLocalFile(fileInput.files[0]);
  });

  dropZone.addEventListener('dragover', (e) => {
    e.preventDefault();
    dropZone.classList.add('dragover');
  });
  dropZone.addEventListener('dragleave', () => dropZone.classList.remove('dragover'));
  dropZone.addEventListener('drop', (e) => {
    e.preventDefault();
    dropZone.classList.remove('dragover');
    const file = e.dataTransfer?.files?.[0];
    if (file) applyLocalFile(file);
  });

  // 2. Tank Visual Hardpoint Calibrator + Custom Vehicle Naming
  const tankSelect = document.getElementById('dev-tank-vis') as HTMLSelectElement;
  const gizmoCheck = document.getElementById('dev-show-gizmos') as HTMLInputElement;
  const scaleIn = document.getElementById('dev-tk-scale') as HTMLInputElement;
  const mgXIn = document.getElementById('dev-mg-x') as HTMLInputElement;
  const mgYIn = document.getElementById('dev-mg-y') as HTMLInputElement;
  const seXIn = document.getElementById('dev-se-x') as HTMLInputElement;
  const seYIn = document.getElementById('dev-se-y') as HTMLInputElement;
  const mzXIn = document.getElementById('dev-mz-x') as HTMLInputElement;
  const mzYIn = document.getElementById('dev-mz-y') as HTMLInputElement;
  const renameInput = document.getElementById('dev-tank-name') as HTMLInputElement | null;

  function refreshAnchorInputs(): void {
    const cfg = TANK_VISUAL_MANIFEST[tankSelect.value];
    if (!cfg) return;
    scaleIn.value = String(cfg.scale);
    mgXIn.value = String(cfg.mainGunOffset.x);
    mgYIn.value = String(cfg.mainGunOffset.y);
    seXIn.value = String(cfg.sePodOffset.x);
    seYIn.value = String(cfg.sePodOffset.y);
    mzXIn.value = String(cfg.muzzleOffset.x);
    mzYIn.value = String(cfg.muzzleOffset.y);
    if (renameInput) {
      const tk = bridge.getState().tanks.find((t) => t.visualId === tankSelect.value);
      if (tk) renameInput.value = tk.name;
    }
  }

  function writeAnchorInputs(): void {
    const cfg = TANK_VISUAL_MANIFEST[tankSelect.value];
    if (!cfg) return;
    cfg.scale = Number(scaleIn.value) || 0.62;
    cfg.mainGunOffset.x = Number(mgXIn.value) || 0;
    cfg.mainGunOffset.y = Number(mgYIn.value) || 0;
    cfg.sePodOffset.x = Number(seXIn.value) || 0;
    cfg.sePodOffset.y = Number(seYIn.value) || 0;
    cfg.muzzleOffset.x = Number(mzXIn.value) || 0;
    cfg.muzzleOffset.y = Number(mzYIn.value) || 0;
  }

  tankSelect.addEventListener('change', refreshAnchorInputs);
  gizmoCheck.addEventListener('change', () => setShowAnchorGizmos(gizmoCheck.checked));
  [scaleIn, mgXIn, mgYIn, seXIn, seYIn, mzXIn, mzYIn].forEach((inp) => {
    inp.addEventListener('input', writeAnchorInputs);
  });

  document.getElementById('btn-apply-tank-name')?.addEventListener('click', () => {
    const nextName = renameInput?.value.trim();
    if (!nextName) return;
    const tk = bridge.getState().tanks.find((t) => t.visualId === tankSelect.value);
    if (tk) {
      tk.name = nextName.slice(0, 14);
      bridge.notify(`★ 已将载具自定义命名为：【${tk.name}】！`);
    }
  });

  document.getElementById('btn-copy-manifest')!.addEventListener('click', () => {
    const id = tankSelect.value;
    const json = JSON.stringify(TANK_VISUAL_MANIFEST[id], null, 2);
    void navigator.clipboard?.writeText(`${id}: ${json}`);
    bridge.notify(`已复制 [${id}] 挂点配置到剪贴板！`);
  });

  // 3. Sandbox, Full CG Unlock & Fleet Quick Actions
  document.getElementById('dev-unlock-fleet')!.addEventListener('click', () => {
    const st = bridge.getState();
    for (const m of st.party) {
      // Canonical Ch.1 combat roster (Ch.1-300): Yang Jian + Zhang Han + Deadlocked Headless Shadow (Feng Quan is Story NPC!)
      m.inParty = m.id !== 'lin';
      m.hp = m.maxHp;
    }
    st.flags.linRecruited = true;
    st.flags.rexRecruited = true;
    st.flags.boltRecruited = true;
    st.flags.tankAcquired = true;

    unlockAndAssignTank(st, 'azure_wolf', true);
    unlockAndAssignTank(st, 'sand_bison', true);
    unlockAndAssignTank(st, 'red_wasp', true);

    st.party.find((p) => p.id === 'kain')!.assignedTankId = 'azure_wolf';
    st.party.find((p) => p.id === 'lin')!.assignedTankId = null;
    st.party.find((p) => p.id === 'rex')!.assignedTankId = 'sand_bison';

    const wolf = st.tanks.find((t) => t.id === 'azure_wolf')!;
    if (!wolf.se) {
      const pod = makeTankPart('se_storm4');
      wolf.storage.push(pod);
      equipTankPart(wolf, pod.uid);
    }
    for (const t of st.tanks) {
      t.sp = getTankMaxSp(t);
      t.specialShells = { ap_shell: 5, cement_shell: 4, napalm_shell: 4, smoke_shell: 3 };
    }
    st.fleetMounted = MAPS[st.mapId].allowsTank;
    st.spiritEssence = Math.max(st.spiritEssence, 36);
    if (!st.humanGearBag.some((g) => g.id === 'ghost_cleaver')) {
      st.humanGearBag.push(
        HUMAN_EQUIPS.ghost_cleaver,
        HUMAN_EQUIPS.ghost_scissors,
        HUMAN_EQUIPS.cursed_music_box,
        HUMAN_EQUIPS.hound_gold_vest,
        HUMAN_EQUIPS.shroud_cloak
      );
    }
    unlockAllCgsGlobal(st);
    bridge.notify('★ 已解锁 4人满编 + 3台战车 + 全部 8 张全屏CG档案 + 传说武具箱！');
  });

  document.getElementById('dev-bt-mob')!.addEventListener('click', () => {
    bridge.startSandboxBattle(['sand_scorpion', 'rogue_turret', 'boom_crawler'], 'desert');
  });
  document.getElementById('dev-bt-guard')!.addEventListener('click', () => {
    bridge.startSandboxBattle(['headless_fiend', 'sand_scorpion'], 'bunker');
  });
  document.getElementById('dev-bt-xiaoqiang')?.addEventListener('click', () => {
    bridge.startSandboxBattle(['wang_xiaoqiang', 'sand_scorpion'], 'bunker');
  });
  document.getElementById('dev-bt-zhao')?.addEventListener('click', () => {
    bridge.startSandboxBattle(['zhao_kaiming', 'boom_crawler'], 'mansion');
  });
  document.getElementById('dev-bt-boss')!.addEventListener('click', () => {
    bridge.startSandboxBattle(['kronos_boss'], 'desert');
  });

  // 4. Teleport, Gold & Save JSON Import/Export
  document.querySelectorAll<HTMLButtonElement>('[data-tp]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const [mapId, xStr, yStr] = btn.dataset.tp!.split(',');
      bridge.teleport(mapId as MapId, Number(xStr), Number(yStr));
    });
  });

  document.getElementById('dev-add-gold')!.addEventListener('click', () => {
    const st = bridge.getState();
    st.gold += 5000;
    st.spiritEssence += 20;
    bridge.notify('测试配额 +5,000 G，灵异媒介 +20！');
  });

  document.getElementById('dev-full-heal')!.addEventListener('click', () => {
    const st = bridge.getState();
    for (const m of st.party) m.hp = m.maxHp;
    for (const t of st.tanks) {
      t.sp = getTankMaxSp(t);
      if (t.mainGun) t.mainGun.ammo = t.mainGun.maxAmmo;
      if (t.se) t.se.ammo = t.se.maxAmmo;
    }
    bridge.notify('全队生命值、战车 SP 与弹药已回满！');
  });

  document.getElementById('dev-export-save')!.addEventListener('click', () => {
    exportSaveJson(bridge.getState());
  });

  const saveImportInput = document.getElementById('dev-import-save') as HTMLInputElement;
  saveImportInput.addEventListener('change', () => {
    const file = saveImportInput.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      try {
        const next = parseImportedSaveJson(String(reader.result));
        bridge.setState(next);
        bridge.notify('成功导入 JSON 存档！');
      } catch (err) {
        bridge.notify('导入失败：' + (err instanceof Error ? err.message : String(err)));
      }
    };
    reader.readAsText(file);
  });

  return { toggle };
}
