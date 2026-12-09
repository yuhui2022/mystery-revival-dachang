// Multi-Slot Save/Load System + Global Persistent CG Archive Unlocks

import { HUMAN_EQUIPS, TANK_PART_TEMPLATES } from '../data/catalog.ts';
import { CG_ARCHIVE } from '../data/cgCatalog.ts';
import { createInitialState } from '../state/gameState.ts';
import type { GameState, HumanEquip, TankPart } from '../types.ts';
import { MAPS } from '../world/maps.ts';

const SLOT_PREFIX = 'iron_echoes_save_slot_';
const AUTOSAVE_KEY = 'iron_echoes_autosave_v2';
const CG_GALLERY_KEY = 'iron_echoes_cg_gallery_v1';

let cachedSaveSlots: SaveSlotSummary[] | null = null;
let cachedAutoSave: SaveSlotSummary | null | undefined = undefined;
let cachedGlobalCgIds: string[] | null = null;

export interface SaveSlotSummary {
  slot: number;
  exists: boolean;
  mapName: string;
  leaderLv: number;
  gold: number;
  tankCount: number;
  savedAt: string;
}

interface StoredSaveEnvelope {
  savedAt: string;
  state: GameState;
}

export function getUnlockedCgIds(state?: GameState): string[] {
  if (!cachedGlobalCgIds) {
    const loaded: string[] = [];
    try {
      const raw = localStorage.getItem(CG_GALLERY_KEY);
      if (raw) {
        const arr = JSON.parse(raw);
        if (Array.isArray(arr)) {
          for (const id of arr) if (typeof id === 'string') loaded.push(id);
        }
      }
    } catch {
      // ignore storage errors
    }
    cachedGlobalCgIds = loaded;
  }
  const set = new Set<string>(cachedGlobalCgIds);
  if (state?.unlockedCgs) {
    for (const id of state.unlockedCgs) set.add(id);
  }
  return Array.from(set);
}

export function unlockCgGlobal(cgId: string, state?: GameState): void {
  const next = new Set<string>(getUnlockedCgIds(state));
  next.add(cgId);
  const arr = Array.from(next);
  cachedGlobalCgIds = null;
  if (state) {
    state.unlockedCgs = arr;
  }
  try {
    localStorage.setItem(CG_GALLERY_KEY, JSON.stringify(arr));
  } catch {
    // ignore storage errors
  }
}

export function unlockAllCgsGlobal(state?: GameState): void {
  for (const c of CG_ARCHIVE) {
    unlockCgGlobal(c.id, state);
  }
}

export function listSaveSlots(): SaveSlotSummary[] {
  if (cachedSaveSlots) return cachedSaveSlots;
  const out: SaveSlotSummary[] = [];
  for (let slot = 1; slot <= 3; slot++) {
    try {
      const raw = localStorage.getItem(`${SLOT_PREFIX}${slot}`);
      if (!raw) {
        out.push({ slot, exists: false, mapName: '— 空白存档槽 —', leaderLv: 0, gold: 0, tankCount: 0, savedAt: '' });
        continue;
      }
      const env = JSON.parse(raw) as StoredSaveEnvelope;
      const st = env.state;
      out.push({
        slot,
        exists: true,
        mapName: MAPS[st.mapId]?.name ?? st.mapId,
        leaderLv: st.party[0]?.level ?? 1,
        gold: st.gold,
        tankCount: st.tanks.filter((t) => t.unlocked).length,
        savedAt: env.savedAt,
      });
    } catch {
      out.push({ slot, exists: false, mapName: '— 存档损坏 —', leaderLv: 0, gold: 0, tankCount: 0, savedAt: '' });
    }
  }
  cachedSaveSlots = out;
  return out;
}

export function saveToSlot(slot: number, state: GameState): { ok: boolean; msg: string } {
  try {
    const now = new Date();
    const stamp = `${now.getMonth() + 1}/${now.getDate()} ${String(now.getHours()).padStart(2, '0')}:${String(now.getMinutes()).padStart(2, '0')}`;
    const env: StoredSaveEnvelope = {
      savedAt: stamp,
      state: structuredClone(state),
    };
    localStorage.setItem(`${SLOT_PREFIX}${slot}`, JSON.stringify(env));
    cachedSaveSlots = null;
    return { ok: true, msg: `★ 已成功保存进度至【存档槽 #${slot}】！` };
  } catch (err) {
    const detail = err instanceof Error ? err.message : String(err);
    return { ok: false, msg: `存档失败（浏览器存储受限或空间已满）：${detail}` };
  }
}

export function saveAutoSlot(state: GameState): boolean {
  try {
    const now = new Date();
    const stamp = `${now.getMonth() + 1}/${now.getDate()} ${String(now.getHours()).padStart(2, '0')}:${String(now.getMinutes()).padStart(2, '0')}`;
    const env: StoredSaveEnvelope = {
      savedAt: stamp,
      state: structuredClone(state),
    };
    localStorage.setItem(AUTOSAVE_KEY, JSON.stringify(env));
    cachedAutoSave = undefined;
    return true;
  } catch {
    return false;
  }
}

export function getAutoSaveSummary(): SaveSlotSummary | null {
  if (cachedAutoSave !== undefined) return cachedAutoSave;
  try {
    const raw = localStorage.getItem(AUTOSAVE_KEY);
    if (!raw) {
      cachedAutoSave = null;
      return null;
    }
    const env = JSON.parse(raw) as StoredSaveEnvelope;
    const st = env.state;
    if (!st || st.saveVersion !== 2) {
      cachedAutoSave = null;
      return null;
    }
    cachedAutoSave = {
      slot: 0,
      exists: true,
      mapName: MAPS[st.mapId]?.name ?? st.mapId,
      leaderLv: st.party[0]?.level ?? 1,
      gold: st.gold,
      tankCount: st.tanks.filter((t) => t.unlocked).length,
      savedAt: env.savedAt,
    };
    return cachedAutoSave;
  } catch {
    cachedAutoSave = null;
    return null;
  }
}

export function loadAutoSave(): GameState | null {
  try {
    const raw = localStorage.getItem(AUTOSAVE_KEY);
    if (!raw) return null;
    const env = JSON.parse(raw) as StoredSaveEnvelope;
    if (!env.state || env.state.saveVersion !== 2) return null;
    return hydrateState(env.state);
  } catch {
    return null;
  }
}

function refreshHumanEquip(eq: HumanEquip | null | undefined): HumanEquip | null {
  if (!eq) return null;
  const tpl = HUMAN_EQUIPS[eq.id];
  if (!tpl) return eq;
  return {
    ...eq,
    name: tpl.name,
    desc: tpl.desc,
    anim: tpl.anim,
    allowedClasses: tpl.allowedClasses,
  };
}

function refreshTankPart(part: TankPart | null | undefined): TankPart | null {
  if (!part) return null;
  const tpl = TANK_PART_TEMPLATES[part.id];
  if (!tpl) return part;
  return {
    ...tpl,
    ...part,
    name: tpl.name,
    desc: tpl.desc,
    anim: tpl.anim,
    uid: part.uid,
    ammo: part.ammo,
    damaged: part.damaged,
  };
}

function hydrateState(raw: GameState): GameState {
  const base = createInitialState();
  const mergedBounties = base.bounties.map((b) => {
    const old = Array.isArray(raw.bounties) ? raw.bounties.find((x) => x.id === b.id) : undefined;
    return old ? { ...b, defeated: old.defeated, claimed: old.claimed } : b;
  });
  const mergedItems = base.items.map((it) => {
    const old = Array.isArray(raw.items) ? raw.items.find((x) => x.id === it.id) : undefined;
    return old ? { ...it, count: old.count } : { ...it, count: it.reusable ? 1 : 0 };
  });
  const mergedFlags: Record<string, boolean | number> = {
    ...base.flags,
    ...(raw.flags && typeof raw.flags === 'object' ? raw.flags : {}),
  };

  // Merge party by id against createInitialState() so newly added members are filled in,
  // and refresh weapon/armor/relic display metadata from HUMAN_EQUIPS.
  const rawParty = Array.isArray(raw.party) ? raw.party : [];
  const mergedParty = base.party.map((defMember) => {
    const old = rawParty.find((x) => x.id === defMember.id);
    const m = old ? { ...defMember, ...old } : { ...defMember };
    m.weapon = refreshHumanEquip(m.weapon) ?? defMember.weapon;
    m.armor = refreshHumanEquip(m.armor) ?? defMember.armor;
    m.relic = refreshHumanEquip(m.relic);
    if (m.id === 'lin') {
      m.name = '冯全';
      m.roleTitle = '鬼雾老牌刑警';
      if (!mergedFlags.caesarLinJoined) {
        m.inParty = false;
        m.assignedTankId = null;
      }
    } else if (m.id === 'rex') {
      m.name = '张韩';
      m.roleTitle = '刺青鬼驭鬼者';
    } else if (m.id === 'bolt') {
      m.name = '死机无头鬼影';
      m.roleTitle = '三鬼死机平衡';
    }
    return m;
  });

  // Merge tanks by id against createInitialState() and refresh TankPart metadata while preserving uid/ammo/damaged.
  const rawTanks = Array.isArray(raw.tanks) ? raw.tanks : [];
  const mergedTanks = base.tanks.map((defTank) => {
    const old = rawTanks.find((x) => x.id === defTank.id);
    const t = old ? { ...defTank, ...old } : { ...defTank };
    t.paintId = t.paintId ?? 'default';
    t.engine = refreshTankPart(t.engine) ?? defTank.engine;
    t.cUnit = refreshTankPart(t.cUnit) ?? defTank.cUnit;
    t.mainGun = refreshTankPart(t.mainGun);
    t.subGun = refreshTankPart(t.subGun);
    t.se = refreshTankPart(t.se);
    t.storage = Array.isArray(t.storage)
      ? t.storage.map((p) => refreshTankPart(p)).filter((p): p is TankPart => p !== null)
      : [];
    t.specialShells = { ...defTank.specialShells, ...(t.specialShells || {}) };
    return t;
  });

  const mergedGearBag = Array.isArray(raw.humanGearBag)
    ? raw.humanGearBag.map((eq) => refreshHumanEquip(eq)).filter((eq): eq is HumanEquip => eq !== null)
    : [];

  const merged: GameState = {
    ...base,
    ...raw,
    flags: mergedFlags,
    party: mergedParty,
    tanks: mergedTanks,
    items: mergedItems,
    bounties: mergedBounties,
    humanGearBag: mergedGearBag,
    spiritEssence: typeof raw.spiritEssence === 'number' ? raw.spiritEssence : 8,
    unlockedCgs: getUnlockedCgIds(raw),
  };
  if (!MAPS[merged.mapId]) {
    merged.mapId = 'rust_anchor';
    merged.x = 12;
    merged.y = 11;
  } else {
    const mp = MAPS[merged.mapId];
    merged.x = Math.max(1, Math.min(mp.width - 2, merged.x));
    merged.y = Math.max(1, Math.min(mp.height - 2, merged.y));
  }
  return merged;
}

export function loadFromSlot(slot: number): GameState | null {
  try {
    const raw = localStorage.getItem(`${SLOT_PREFIX}${slot}`);
    if (!raw) return null;
    const env = JSON.parse(raw) as StoredSaveEnvelope;
    if (!env.state || env.state.saveVersion !== 2) return null;
    return hydrateState(env.state);
  } catch {
    return null;
  }
}

export function exportSaveJson(state: GameState): void {
  const blob = new Blob([JSON.stringify(state, null, 2)], { type: 'application/json' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `iron_echoes_save_${Date.now()}.json`;
  a.click();
  URL.revokeObjectURL(url);
}

export function parseImportedSaveJson(jsonText: string): GameState {
  const parsed = JSON.parse(jsonText) as GameState;
  if (!parsed || !Array.isArray(parsed.party) || !Array.isArray(parsed.tanks)) {
    throw new Error('无效的存档 JSON 格式');
  }
  return hydrateState(parsed);
}
