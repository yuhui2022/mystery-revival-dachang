import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, '..');

function toImportUrl(relPath) {
  return pathToFileURL(path.join(ROOT, relPath)).href;
}

export async function runDataValidation() {
  const errors = [];
  const t0 = performance.now();

  const [manifestMod, catalogMod, cgMod, storyMod, mapsMod] = await Promise.all([
    import(toImportUrl('src/data/assetManifest.ts')),
    import(toImportUrl('src/data/catalog.ts')),
    import(toImportUrl('src/data/cgCatalog.ts')),
    import(toImportUrl('src/data/story.ts')),
    import(toImportUrl('src/world/maps.ts')),
  ]);

  const { SPRITE_MANIFEST } = manifestMod;
  const { HUMAN_EQUIPS, TANK_PART_TEMPLATES, DEFAULT_ITEMS, BURIED_TREASURES, ENEMIES } = catalogMod;
  const { CG_ARCHIVE } = cgMod;
  const { STORY_SCRIPTS } = storyMod;
  const { MAPS, isTileWalkable } = mapsMod;

  const itemIds = new Set(DEFAULT_ITEMS.map((it) => it.id));
  const cgIds = new Set(CG_ARCHIVE.map((c) => c.id));

  // 1. Maps: row/col dimensions, no sparse holes, portals, NPCs
  for (const [mapId, mp] of Object.entries(MAPS)) {
    const tiles = mp.tiles;
    if (!Array.isArray(tiles)) {
      errors.push(`[Map:${mapId}] tiles is not an array`);
      continue;
    }
    if (tiles.length !== mp.height) {
      errors.push(`[Map:${mapId}] tiles.length (${tiles.length}) !== height (${mp.height})`);
    }
    for (let y = 0; y < tiles.length; y++) {
      if (!(y in tiles) || !Array.isArray(tiles[y])) {
        errors.push(`[Map:${mapId}] sparse hole or invalid row at y=${y}`);
        continue;
      }
      if (tiles[y].length !== mp.width) {
        errors.push(`[Map:${mapId}] row y=${y} length (${tiles[y].length}) !== width (${mp.width})`);
      }
      for (let x = 0; x < tiles[y].length; x++) {
        if (!(x in tiles[y]) || !tiles[y][x]) {
          errors.push(`[Map:${mapId}] sparse hole or empty tile at (${x},${y})`);
        }
      }
    }

    // Portals
    for (const p of mp.portals || []) {
      const dest = MAPS[p.toMap];
      if (!dest) {
        errors.push(`[Map:${mapId}] portal (${p.x},${p.y}) targets unknown map "${p.toMap}"`);
        continue;
      }
      if (p.toX < 0 || p.toX >= dest.width || p.toY < 0 || p.toY >= dest.height) {
        errors.push(`[Map:${mapId}] portal (${p.x},${p.y}) -> ${p.toMap}(${p.toX},${p.toY}) out of bounds`);
        continue;
      }
      const destRow = dest.tiles[p.toY];
      const destTile = Array.isArray(destRow) ? destRow[p.toX] : undefined;
      if (!destTile || !isTileWalkable(destTile, false)) {
        errors.push(`[Map:${mapId}] portal (${p.x},${p.y}) -> ${p.toMap}(${p.toX},${p.toY}) lands on unwalkable tile "${destTile}"`);
      }
    }

    // NPCs
    for (const npc of mp.npcs || []) {
      if (npc.x < 0 || npc.x >= mp.width || npc.y < 0 || npc.y >= mp.height) {
        errors.push(`[Map:${mapId}] NPC "${npc.id}" at (${npc.x},${npc.y}) out of bounds (${mp.width}x${mp.height})`);
      }
    }
  }

  // 2. Buried treasures in bounds
  for (const tr of BURIED_TREASURES) {
    const mp = MAPS[tr.mapId];
    if (!mp) {
      errors.push(`[Buried:${tr.id}] unknown map "${tr.mapId}"`);
      continue;
    }
    if (tr.x < 0 || tr.x >= mp.width || tr.y < 0 || tr.y >= mp.height) {
      errors.push(`[Buried:${tr.id}] (${tr.x},${tr.y}) out of bounds on "${tr.mapId}"`);
    }
  }

  // 3. ENEMIES skill chance sum ≈ 1
  for (const [eid, e] of Object.entries(ENEMIES)) {
    const sum = (e.skills || []).reduce((acc, s) => acc + (s.chance || 0), 0);
    if (Math.abs(sum - 1) > 0.02) {
      errors.push(`[Enemy:${eid}] skill chances sum to ${sum.toFixed(3)} (expected ≈ 1.0)`);
    }
  }

  // 4. SPRITE_MANIFEST url files exist on disk
  for (const [sid, entry] of Object.entries(SPRITE_MANIFEST)) {
    const rel = String(entry.url || '').replace(/^\.\//, '');
    const full = path.join(ROOT, rel);
    if (!fs.existsSync(full)) {
      errors.push(`[Manifest:${sid}] missing asset file "${entry.url}"`);
    }
  }

  // 5. STORY_SCRIPTS recursive validation
  function checkCommands(cmds, ctxPath) {
    if (!Array.isArray(cmds)) return;
    cmds.forEach((cmd, idx) => {
      const loc = `${ctxPath}[${idx}](${cmd.op})`;
      if (cmd.op === 'openPanel' && idx !== cmds.length - 1) {
        errors.push(`[Script:${loc}] openPanel must be the last command in its block`);
      }
      if (cmd.op === 'say' && cmd.portrait && !(cmd.portrait in SPRITE_MANIFEST)) {
        errors.push(`[Script:${loc}] unknown portrait "${cmd.portrait}"`);
      }
      if (cmd.op === 'cg' && !cgIds.has(cmd.cgId)) {
        errors.push(`[Script:${loc}] unknown cgId "${cmd.cgId}"`);
      }
      if (cmd.op === 'giveItem' && !itemIds.has(cmd.itemId)) {
        errors.push(`[Script:${loc}] unknown itemId "${cmd.itemId}"`);
      }
      if (cmd.op === 'giveGear' && !(cmd.equipId in HUMAN_EQUIPS)) {
        errors.push(`[Script:${loc}] unknown equipId "${cmd.equipId}"`);
      }
      if (cmd.op === 'giveTankPart' && !(cmd.partId in TANK_PART_TEMPLATES)) {
        errors.push(`[Script:${loc}] unknown partId "${cmd.partId}"`);
      }
      if (cmd.op === 'teleport') {
        const dest = MAPS[cmd.mapId];
        if (!dest) {
          errors.push(`[Script:${loc}] unknown mapId "${cmd.mapId}"`);
        } else if (cmd.x < 0 || cmd.x >= dest.width || cmd.y < 0 || cmd.y >= dest.height) {
          errors.push(`[Script:${loc}] teleport target ${cmd.mapId}(${cmd.x},${cmd.y}) out of bounds`);
        } else {
          const tile = dest.tiles[cmd.y]?.[cmd.x];
          if (!tile || !isTileWalkable(tile, false)) {
            errors.push(`[Script:${loc}] teleport target ${cmd.mapId}(${cmd.x},${cmd.y}) unwalkable tile "${tile}"`);
          }
        }
      }
      if (cmd.op === 'battle') {
        for (const eid of cmd.enemies || []) {
          if (!(eid in ENEMIES)) {
            errors.push(`[Script:${loc}] unknown enemy "${eid}"`);
          }
        }
        if (cmd.onWin) checkCommands(cmd.onWin, `${loc}.onWin`);
      }
      if (cmd.op === 'choice') {
        (cmd.options || []).forEach((opt, oi) => {
          if (opt.steps) checkCommands(opt.steps, `${loc}.options[${oi}].steps`);
        });
      }
    });
  }

  for (const [scriptId, cmds] of Object.entries(STORY_SCRIPTS)) {
    checkCommands(cmds, scriptId);
  }

  const ms = Math.round(performance.now() - t0);
  return { ok: errors.length === 0, errors, ms };
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const res = await runDataValidation();
  if (!res.ok) {
    for (const err of res.errors) console.error(`[Data Error] ${err}`);
    console.error(`Data validation FAILED (${res.errors.length} error(s)) in ${res.ms}ms.`);
    process.exit(1);
  }
  console.log(`Data validation OK in ${res.ms}ms.`);
}
