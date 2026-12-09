// Manifest-Driven Sprite, Sheet Animation & Modular Tank Renderer (960x540)
// Supports single PNGs, multi-frame SpriteSheets, runtime Drag-and-Drop PNG preview, and F2 Anchor Crosshairs!

import { SPRITE_MANIFEST, TANK_VISUAL_MANIFEST } from '../data/assetManifest.ts';
import type { CharacterId, Direction, TankPaintId, TankState } from '../types.ts';

function getPaintFilter(paintId?: TankPaintId): string {
  switch (paintId) {
    case 'crimson_eye':
      return 'hue-rotate(-38deg) saturate(1.45) contrast(1.08)';
    case 'abyss_cyan':
      return 'hue-rotate(138deg) saturate(1.15) brightness(0.92)';
    case 'obsidian_gold':
      return 'contrast(1.38) brightness(0.82) saturate(1.25)';
    case 'pale_bone':
      return 'saturate(0.18) brightness(1.18) contrast(1.15)';
    default:
      return 'none';
  }
}

const spriteBank = new Map<string, HTMLImageElement>();
export let showAnchorGizmos = false;

export function setShowAnchorGizmos(v: boolean): void {
  showAnchorGizmos = v;
}

function loadManifestEntry(id: string, url: string): void {
  if (!url) return;
  const img = new Image();
  img.src = url;
  img.onload = () => spriteBank.set(id, img);
}

for (const [id, entry] of Object.entries(SPRITE_MANIFEST)) {
  loadManifestEntry(id, entry.url);
}

/**
 * Runtime Sprite Replacement API: Swap any manifest entry's PNG or SpriteSheet URL on the fly!
 */
export function registerExternalSprite(id: string, url: string, sheetCols?: number, sheetRows?: number): void {
  if (SPRITE_MANIFEST[id]) {
    SPRITE_MANIFEST[id].url = url;
    if (sheetCols && sheetCols > 1) {
      SPRITE_MANIFEST[id].kind = 'sheet';
      SPRITE_MANIFEST[id].cols = sheetCols;
      SPRITE_MANIFEST[id].rows = sheetRows ?? 1;
    } else {
      SPRITE_MANIFEST[id].kind = 'single';
    }
  } else {
    SPRITE_MANIFEST[id] = {
      id,
      url,
      kind: sheetCols && sheetCols > 1 ? 'sheet' : 'single',
      cols: sheetCols,
      rows: sheetRows,
      scale: 1,
    };
  }
  loadManifestEntry(id, url);
}

export function getAssetImage(id: string): HTMLImageElement | undefined {
  return spriteBank.get(id);
}

function drawManifestEntry(
  ctx: CanvasRenderingContext2D,
  id: string,
  x: number,
  y: number,
  clipName: string,
  animTime: number,
  extraScale = 1
): { w: number; h: number } | null {
  const img = spriteBank.get(id);
  if (!img) return null;
  const meta = SPRITE_MANIFEST[id];
  const scale = (meta?.scale ?? 1) * extraScale;
  const ox = meta?.offsetX ?? 0;
  const oy = meta?.offsetY ?? 0;

  if (meta?.kind === 'sheet' && (meta.cols ?? 1) > 1) {
    const cols = meta.cols ?? 1;
    const rows = meta.rows ?? 1;
    const fw = Math.floor(img.width / cols);
    const fh = Math.floor(img.height / rows);
    const clip = meta.clips?.[clipName];
    const frames = clip?.frames ?? [0];
    const fps = clip?.fps ?? 6;
    const fIdx = frames[Math.floor(animTime * fps) % frames.length];
    const sx = (fIdx % cols) * fw;
    const sy = Math.floor(fIdx / cols) * fh;
    const dw = Math.round(fw * scale);
    const dh = Math.round(fh * scale);
    ctx.drawImage(img, sx, sy, fw, fh, Math.round(x + ox), Math.round(y + oy), dw, dh);
    return { w: dw, h: dh };
  }

  const dw = Math.round(img.width * scale);
  const dh = Math.round(img.height * scale);
  ctx.drawImage(img, Math.round(x + ox), Math.round(y + oy), dw, dh);
  return { w: dw, h: dh };
}

// High-Detail 40x44 Overworld Chibi Fallback Cache (automatically overridden if ow_* has a sheet URL!)
const owCache = new Map<string, HTMLCanvasElement>();

function getBakedOverworldChar(kind: string, frame: number): HTMLCanvasElement {
  const key = `${kind}_${frame}`;
  const hit = owCache.get(key);
  if (hit) return hit;

  const c = document.createElement('canvas');
  c.width = 40;
  c.height = 44;
  const g = c.getContext('2d')!;
  const stride = frame === 1 ? 2 : frame === 2 ? -2 : 0;

  let hair = '#1c1e28';
  let hairHi = '#3d4259';
  let band = '#d92b38';
  let coat = '#252836';
  let coatHi = '#434861';
  let visor = '#ff3242';

  if (kind === 'lin') {
    hair = '#222533';
    hairHi = '#464d66';
    band = '#9ad8ff';
    coat = '#dce4f2';
    coatHi = '#ffffff';
    visor = '';
  } else if (kind === 'rex') {
    hair = '#543828';
    hairHi = '#82583f';
    band = '#222430';
    coat = '#cfa034';
    coatHi = '#ffe074';
    visor = '';
  } else if (kind === 'npc_hunter') {
    hair = '#543828';
    hairHi = '#82583f';
    band = '#d49b42';
    coat = '#7d492c';
    coatHi = '#a86843';
    visor = '';
  } else if (kind === 'npc_mech') {
    hair = '#3d4454';
    hairHi = '#68748f';
    band = '#e06d2b';
    coat = '#2e6b4e';
    coatHi = '#4a9972';
    visor = '';
  } else if (kind === 'npc_doc') {
    hair = '#b8c4d9';
    hairHi = '#e8f0ff';
    band = '#4fd4e6';
    coat = '#cfd6e6';
    coatHi = '#f2f6ff';
    visor = '#5df29b';
  } else if (kind === 'npc_bar') {
    hair = '#382430';
    hairHi = '#634055';
    band = '#c99846';
    coat = '#78324c';
    coatHi = '#a64b6d';
    visor = '';
  }

  g.fillStyle = '#121018';
  g.fillRect(11, 35 + (stride > 0 ? -1 : 0), 7, 7);
  g.fillRect(22, 35 + (stride < 0 ? -1 : 0), 7, 7);
  g.fillStyle = '#4c4340';
  g.fillRect(13, 36 + (stride > 0 ? -1 : 0), 4, 4);
  g.fillRect(23, 36 + (stride < 0 ? -1 : 0), 4, 4);

  g.fillStyle = '#121018';
  g.fillRect(8, 21, 24, 16);
  g.fillStyle = coat;
  g.fillRect(10, 23, 20, 13);
  g.fillStyle = coatHi;
  g.fillRect(11, 23, 6, 11);
  g.fillRect(23, 23, 6, 11);
  g.fillStyle = '#2d2936';
  g.fillRect(17, 24, 6, 10);
  g.fillStyle = '#f2c957';
  g.fillRect(18, 30, 4, 3);
  if (kind === 'kain' || kind === 'lin') {
    g.fillStyle = '#d94136';
    g.fillRect(12, 21, 16, 4);
  }
  g.fillStyle = kind === 'rex' ? '#e6b24c' : '#f0be95';
  g.fillRect(9, 28 + stride * 0.5, 3, 4);
  g.fillRect(28, 28 - stride * 0.5, 3, 4);

  g.fillStyle = '#121018';
  g.fillRect(9, 5, 22, 18);
  g.fillStyle = '#f2c29b';
  g.fillRect(12, 12, 16, 10);
  g.fillStyle = '#d19871';
  g.fillRect(12, 19, 16, 3);
  g.fillStyle = '#161421';
  g.fillRect(14, 15, 3, 4);
  g.fillRect(23, 15, 3, 4);
  g.fillStyle = '#ffffff';
  g.fillRect(14, 15, 1, 2);
  g.fillRect(23, 15, 1, 2);
  if (visor) {
    g.fillStyle = visor;
    g.fillRect(13, 14, 6, 4);
  }

  g.fillStyle = hair;
  g.fillRect(10, 6, 20, 7);
  g.fillRect(10, 11, 3, 5);
  g.fillRect(27, 11, 3, 5);
  g.fillStyle = hairHi;
  g.fillRect(13, 7, 14, 3);
  g.fillStyle = band;
  g.fillRect(11, 10, 18, 3);

  owCache.set(key, c);
  return c;
}

function getBakedOverworldDog(frame: number): HTMLCanvasElement {
  const key = `ow_bolt_${frame}`;
  const hit = owCache.get(key);
  if (hit) return hit;

  const c = document.createElement('canvas');
  c.width = 40;
  c.height = 38;
  const g = c.getContext('2d')!;
  const stride = frame === 1 ? 1 : 0;

  g.fillStyle = '#121018';
  g.fillRect(8, 6, 6, 8);
  g.fillRect(20, 6, 6, 8);
  g.fillRect(7, 11, 22, 14);
  g.fillStyle = '#9e6b43';
  g.fillRect(9, 8, 4, 5);
  g.fillRect(21, 8, 4, 5);
  g.fillRect(9, 13, 18, 10);
  g.fillStyle = '#3d2e28';
  g.fillRect(12, 18, 10, 5);
  g.fillStyle = '#5ce6ff';
  g.fillRect(11, 15, 5, 3);
  g.fillStyle = '#161421';
  g.fillRect(20, 15, 3, 3);

  g.fillStyle = '#121018';
  g.fillRect(10, 21, 24, 13);
  g.fillStyle = '#8b9bb8';
  g.fillRect(12, 23, 20, 8);
  g.fillStyle = '#dce6f7';
  g.fillRect(14, 23, 14, 3);
  g.fillStyle = '#d94136';
  g.fillRect(11, 22, 14, 3);
  g.fillStyle = '#785233';
  g.fillRect(12, 31 - stride, 4, 5);
  g.fillRect(19, 31 + stride, 4, 5);
  g.fillRect(27, 31 - stride, 4, 5);

  owCache.set(key, c);
  return c;
}

export function drawOverworldActor(
  ctx: CanvasRenderingContext2D,
  id: CharacterId | 'npc_hunter' | 'npc_mech' | 'npc_doc' | 'npc_bar' | 'npc_wang' | 'npc_zhangwei',
  x: number,
  y: number,
  facing: Direction,
  stepPhase: number
): void {
  const sheetId = `ow_${id}`;
  const customSheet = spriteBank.get(sheetId);
  if (customSheet) {
    const meta = SPRITE_MANIFEST[sheetId];
    const cols = meta?.cols ?? 3;
    const rows = meta?.rows ?? 4;
    const fw = Math.floor(customSheet.width / cols);
    const fh = Math.floor(customSheet.height / rows);
    // Standard RPG Maker 4-row convention: 0=Down, 1=Left, 2=Right, 3=Up
    const dirRow = facing === 'down' ? 0 : facing === 'left' ? 1 : facing === 'right' ? 2 : 3;
    const col = Math.floor(stepPhase * cols) % cols;
    const dw = id === 'bolt' ? 46 : 40;
    const dh = id === 'bolt' ? 42 : 44;
    const ox = id === 'bolt' ? -3 : 0;
    ctx.save();
    ctx.fillStyle = 'rgba(0, 0, 0, 0.38)';
    ctx.beginPath();
    ctx.ellipse(Math.round(x + 20), Math.round(y + 38), id === 'bolt' ? 14 : 11, 4.5, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.imageSmoothingEnabled = false;
    ctx.drawImage(
      customSheet,
      col * fw,
      Math.min(rows - 1, dirRow) * fh,
      fw,
      fh,
      Math.round(x + ox),
      Math.round(y - 5),
      dw,
      dh
    );
    ctx.restore();
    return;
  }

  const frame = stepPhase > 0.66 ? 2 : stepPhase > 0.33 ? 1 : 0;
  const bob = Math.round(Math.sin(stepPhase * Math.PI * 2) * 1.5);
  const px = Math.round(x);
  const py = Math.round(y - 4);

  ctx.save();
  ctx.fillStyle = 'rgba(0, 0, 0, 0.38)';
  ctx.beginPath();
  ctx.ellipse(px + 20, py + 41, 12, 4.5, 0, 0, Math.PI * 2);
  ctx.fill();

  const img = id === 'bolt' ? getBakedOverworldDog(frame) : getBakedOverworldChar(id, frame);
  ctx.imageSmoothingEnabled = false;
  if (facing === 'right') {
    ctx.translate(px + 40, py + bob);
    ctx.scale(-1, 1);
    ctx.drawImage(img, 0, 0);
  } else {
    ctx.drawImage(img, px, py + bob);
  }
  ctx.restore();
}

export function drawTankTopDown(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  facing: Direction,
  trackTick: number,
  visualId = 'azure_wolf',
  paintId: TankPaintId = 'default'
): void {
  const px = Math.round(x);
  const py = Math.round(y);
  const treadShift = Math.floor(trackTick * 6) % 4;

  const hullMain =
    visualId === 'red_wasp' ? '#9e2830' : visualId === 'sand_bison' ? '#3d6361' : '#b88c2e';
  const hullHi =
    visualId === 'red_wasp' ? '#d94c4c' : visualId === 'sand_bison' ? '#689c97' : '#f2c957';
  const stripe =
    visualId === 'red_wasp' ? '#ffe074' : visualId === 'sand_bison' ? '#ff3842' : '#d93238';

  ctx.save();
  ctx.fillStyle = 'rgba(0, 0, 0, 0.45)';
  ctx.beginPath();
  ctx.ellipse(px + 20, py + 23, 20, 18, 0, 0, Math.PI * 2);
  ctx.fill();

  const pFilter = getPaintFilter(paintId);
  if (pFilter !== 'none') ctx.filter = pFilter;

  ctx.translate(px + 20, py + 20);
  const rot =
    facing === 'up' ? 0 :
    facing === 'right' ? Math.PI / 2 :
    facing === 'down' ? Math.PI : -Math.PI / 2;
  ctx.rotate(rot);
  ctx.translate(-22, -22);

  if (visualId === 'sand_bison') {
    // Top-Down Ghost Bus 4444 (青黑色车顶 + 旧黄车身 + 4444红光牌 + 橡胶双后轮)
    ctx.fillStyle = '#101218';
    for (const wy of [6, 30, 36]) {
      ctx.fillRect(4, wy, 4, 7);
      ctx.fillRect(36, wy, 4, 7);
    }
    ctx.fillStyle = '#141a20';
    ctx.fillRect(6, 1, 32, 43);
    ctx.fillStyle = '#9e7428';
    ctx.fillRect(7, 2, 30, 41);
    ctx.fillStyle = '#3c5e63';
    ctx.fillRect(9, 4, 26, 37);
    ctx.fillStyle = '#628e92';
    ctx.fillRect(11, 8, 22, 29);
    // Front dark windshield & glowing 4444 LED strip
    ctx.fillStyle = '#182430';
    ctx.fillRect(9, 3, 26, 5);
    ctx.fillStyle = '#ff3242';
    ctx.fillRect(15, 2, 14, 2);
    // Roof AC containment unit & skylights
    ctx.fillStyle = '#263b40';
    ctx.fillRect(14, 14, 16, 12);
    ctx.fillStyle = '#8cb8bc';
    ctx.fillRect(16, 16, 12, 8);
    ctx.fillStyle = '#1c2a30';
    ctx.fillRect(16, 30, 12, 5);
    // Eerie yellow headlights
    ctx.fillStyle = '#ffe885';
    ctx.fillRect(9, 1, 5, 2);
    ctx.fillRect(30, 1, 5, 2);
    ctx.restore();
    return;
  }

  if (visualId === 'red_wasp') {
    // Top-Down Haunted Retro Sedan Taxi (暗红轿车轮廓 + 玻璃前风挡 + 黄金腰线 + TAXI红顶灯)
    ctx.fillStyle = '#101218';
    for (const wy of [7, 30]) {
      ctx.fillRect(5, wy, 4, 8);
      ctx.fillRect(35, wy, 4, 8);
    }
    ctx.fillStyle = '#1a1016';
    ctx.fillRect(8, 3, 28, 38);
    ctx.fillStyle = '#9e2430';
    ctx.fillRect(10, 5, 24, 34);
    ctx.fillStyle = '#d43b46';
    ctx.fillRect(12, 6, 20, 9);
    // Gold trim rails
    ctx.fillStyle = '#e8b948';
    ctx.fillRect(9, 8, 1, 28);
    ctx.fillRect(34, 8, 1, 28);
    // Front & rear windshields
    ctx.fillStyle = '#1c2b3b';
    ctx.fillRect(11, 14, 22, 6);
    ctx.fillRect(12, 30, 20, 4);
    // Sedan roof + glowing TAXI sign
    ctx.fillStyle = '#b82c38';
    ctx.fillRect(12, 20, 20, 10);
    ctx.fillStyle = '#1a1016';
    ctx.fillRect(15, 22, 14, 5);
    ctx.fillStyle = '#ff3846';
    ctx.fillRect(16, 23, 12, 3);
    ctx.fillStyle = '#ffe699';
    ctx.fillRect(19, 24, 6, 1);
    // Headlights & crimson taillights
    ctx.fillStyle = '#ffe885';
    ctx.fillRect(11, 4, 5, 2);
    ctx.fillRect(28, 4, 5, 2);
    ctx.fillStyle = '#ff2e3d';
    ctx.fillRect(11, 38, 5, 2);
    ctx.fillRect(28, 38, 5, 2);
    ctx.restore();
    return;
  }

  // Default: 24K Gold Special-Ops Tank (azure_wolf)
  ctx.fillStyle = '#141620';
  ctx.fillRect(1, 3, 10, 38);
  ctx.fillRect(33, 3, 10, 38);
  ctx.fillStyle = '#3d4457';
  ctx.fillRect(3, 5, 6, 34);
  ctx.fillRect(35, 5, 6, 34);
  ctx.fillStyle = '#cfa034';
  for (let ty = 5 + treadShift; ty < 37; ty += 5) {
    ctx.fillRect(3, ty, 6, 2);
    ctx.fillRect(35, ty, 6, 2);
  }

  ctx.fillStyle = '#141824';
  ctx.fillRect(8, 4, 28, 35);
  ctx.fillStyle = hullMain;
  ctx.fillRect(10, 6, 24, 31);
  ctx.fillStyle = hullHi;
  ctx.fillRect(12, 8, 20, 12);
  ctx.fillStyle = stripe;
  ctx.fillRect(11, 9, 22, 3);
  ctx.fillStyle = '#252c3d';
  ctx.fillRect(13, 31, 18, 4);

  ctx.fillStyle = '#141824';
  ctx.fillRect(12, 13, 20, 18);
  ctx.fillStyle = hullMain;
  ctx.fillRect(14, 15, 16, 14);
  ctx.fillStyle = hullHi;
  ctx.fillRect(16, 16, 12, 6);
  ctx.fillStyle = '#ff3242';
  ctx.fillRect(15, 15, 4, 2);

  ctx.fillStyle = '#141824';
  ctx.fillRect(19, -7, 6, 22);
  ctx.fillStyle = '#e0b040';
  ctx.fillRect(20, -5, 4, 19);
  ctx.fillStyle = '#fff0a6';
  ctx.fillRect(21, -5, 2, 18);
  ctx.fillStyle = '#78561e';
  ctx.fillRect(18, -8, 8, 4);

  ctx.restore();
}

/**
 * Renders a 2D pixel sprite with foot-anchored breathing squash-stretch and 8-band
 * upper-body wind sway / attack lean / recoil so characters & ghosts never look like rigid stickers.
 */
function drawLivingSlicedImage(
  ctx: CanvasRenderingContext2D,
  img: HTMLImageElement,
  px: number,
  py: number,
  dw: number,
  dh: number,
  animTime: number,
  phaseOffset: number,
  leanTopPx: number,
  swayAmpPx: number,
  wetReflection = false
): void {
  // 1. Subtle rain-slicked wet asphalt reflection underneath feet
  if (wetReflection) {
    ctx.save();
    ctx.globalAlpha = 0.14;
    ctx.translate(Math.round(px), Math.round(py + dh - 3));
    ctx.scale(1, -0.24);
    ctx.filter = 'brightness(0.45) blur(0.5px)';
    ctx.drawImage(img, 0, 0, Math.round(dw), Math.round(dh));
    ctx.restore();
  }

  // 2. Foot-anchored breathing squash & stretch
  const breath = Math.sin(animTime * 3.3 + phaseOffset);
  const scaleY = 1 + breath * 0.024;
  const scaleX = 1 - breath * 0.014;
  const adjW = dw * scaleX;
  const adjH = dh * scaleY;
  const baseX = px + (dw - adjW) * 0.5;
  const baseY = py + (dh - adjH); // Feet remain 100% locked to py + dh!

  const bands = 8;
  const srcBandH = img.height / bands;
  const dstBandH = adjH / bands;

  for (let b = 0; b < bands; b++) {
    // weight = 1.0 at head (b=0), 0.0 at boots (b=bands-1)
    const upperWeight = (bands - 1 - b) / (bands - 1);
    const wave = Math.sin(animTime * 3.6 + phaseOffset - b * 0.35) * swayAmpPx * upperWeight;
    const bandDx = leanTopPx * Math.pow(upperWeight, 1.15) + wave;

    const sy0 = Math.floor(b * srcBandH);
    const sy1 = b === bands - 1 ? img.height : Math.ceil((b + 1) * srcBandH);
    const sh = Math.max(1, sy1 - sy0);

    const dy0 = Math.floor(baseY + b * dstBandH);
    const dy1 = b === bands - 1 ? Math.round(baseY + adjH) : Math.ceil(baseY + (b + 1) * dstBandH);
    const dhBand = Math.max(1, dy1 - dy0);

    ctx.drawImage(
      img,
      0,
      sy0,
      img.width,
      sh,
      Math.round(baseX + bandDx),
      dy0,
      Math.round(adjW),
      dhBand
    );
  }
}

export function drawBattlePartyMember(
  ctx: CanvasRenderingContext2D,
  id: CharacterId,
  x: number,
  y: number,
  animTime: number,
  pose: 'idle' | 'attack' | 'hurt' | 'dead',
  extraScale = 1,
  battleFx = false
): void {
  const assetId = `battle_${id}`;
  const img = spriteBank.get(assetId);
  const px = Math.round(x);
  const py = Math.round(y);

  ctx.save();
  ctx.imageSmoothingEnabled = false;

  const baseW = img ? img.width * (SPRITE_MANIFEST[assetId]?.scale ?? 1) * extraScale : 96 * extraScale;
  const baseH = img ? img.height * (SPRITE_MANIFEST[assetId]?.scale ?? 1) * extraScale : 104 * extraScale;

  // Ground contact shadow (pulsing subtly with breathing)
  const phase = id === 'lin' ? 1.5 : id === 'rex' ? 2.9 : id === 'bolt' ? 4.1 : 0.2;
  const shadowPulse = 1 - Math.sin(animTime * 3.3 + phase) * 0.05;
  ctx.fillStyle = 'rgba(0, 0, 0, 0.48)';
  ctx.beginPath();
  ctx.ellipse(px + baseW * 0.52, py + baseH - 3, baseW * 0.36 * shadowPulse, 6 * extraScale, 0, 0, Math.PI * 2);
  ctx.fill();

  if (!img) {
    ctx.restore();
    return;
  }

  if (pose === 'dead') {
    ctx.translate(px + baseW * 0.5, py + baseH - 8);
    ctx.rotate(Math.PI / 2);
    ctx.globalAlpha = 0.68;
    drawManifestEntry(ctx, assetId, -baseW * 0.5, -baseH * 0.5, 'dead', animTime, extraScale);
    ctx.restore();
    return;
  }

  const shake = pose === 'hurt' ? (Math.floor(animTime * 36) % 2 === 0 ? 4 : -4) : 0;
  const leanPx = pose === 'attack' ? -7 * extraScale : pose === 'hurt' ? 8 * extraScale : 0;
  const swayPx = pose === 'idle' ? 1.5 * extraScale : 0.6 * extraScale;

  ctx.save();
  if (pose === 'hurt') {
    ctx.filter = 'brightness(2.1) contrast(1.2)';
  }
  drawLivingSlicedImage(ctx, img, px + shake, py, baseW, baseH, animTime, phase, leanPx, swayPx, battleFx);
  ctx.restore();

  // Character-specific live micro-VFX (Ghost Eye glint, Floating Gold Cube runes, 24K sparkles, Nightmare smoke!)
  if (battleFx) {
    ctx.save();
    if (id === 'kain') {
      // Yang Jian: Pulsing crimson Ghost-Eye glint + rising coat Ghost-Domain embers
      const glint = 0.55 + 0.45 * Math.sin(animTime * 7.5);
      ctx.fillStyle = `rgba(255, 38, 62, ${glint})`;
      ctx.fillRect(Math.round(px + baseW * 0.42), Math.round(py + baseH * 0.14), 3, 4);
      for (let i = 0; i < 3; i++) {
        const p = (animTime * 1.4 + i * 0.33) % 1;
        const ex = px + baseW * (0.28 + i * 0.22) + Math.sin(animTime * 4 + i) * 4;
        const ey = py + baseH * 0.86 - p * 26 * extraScale;
        ctx.fillStyle = `rgba(255, 42, 68, ${(1 - p) * 0.78})`;
        ctx.fillRect(Math.round(ex), Math.round(ey), 2, 3);
      }
      if (pose === 'attack') {
        // Pure-supernatural Ghost-Eye spatial distortion ripples (no firearm aiming laser!)
        const pulse = 1 + 0.18 * Math.sin(animTime * 18);
        ctx.strokeStyle = 'rgba(255, 42, 68, 0.82)';
        ctx.lineWidth = 1.6;
        ctx.beginPath();
        ctx.arc(px + 8, py + baseH * 0.29, 10 * extraScale * pulse, Math.PI * 0.65, Math.PI * 1.35);
        ctx.stroke();
        ctx.strokeStyle = 'rgba(255, 168, 178, 0.65)';
        ctx.lineWidth = 1.2;
        ctx.beginPath();
        ctx.arc(px + 8, py + baseH * 0.29, 17 * extraScale * pulse, Math.PI * 0.72, Math.PI * 1.28);
        ctx.stroke();
      }
    } else if (id === 'lin') {
      // Feng Quan (鬼雾·坟土刑警): Swirling pale-cyan Ghost Fog wisps + dark Grave-Soil motes!
      for (let i = 0; i < 3; i++) {
        const p = (animTime * 1.15 + i * 0.33) % 1;
        const fx = px + baseW * (0.24 + i * 0.26) + Math.sin(animTime * 3.2 + i * 1.7) * 6 * extraScale;
        const fy = py + baseH * 0.84 - p * 30 * extraScale;
        ctx.fillStyle = i === 1 ? `rgba(92, 68, 46, ${(1 - p) * 0.85})` : `rgba(125, 242, 228, ${(1 - p) * 0.68})`;
        ctx.fillRect(Math.round(fx), Math.round(fy), i === 1 ? 3 : 4, 2);
      }
      const handGlow = 0.45 + 0.35 * Math.sin(animTime * 5.2);
      ctx.fillStyle = `rgba(110, 245, 230, ${handGlow})`;
      ctx.fillRect(Math.round(px + baseW * 0.82), Math.round(py + baseH * 0.36), 3, 3);
    } else if (id === 'rex') {
      // Zhang Han (背后恶鬼刺青): Pulsing crimson Demon-Tattoo eye flare + rising dark shadow wisps!
      const demonGlint = 0.5 + 0.5 * Math.sin(animTime * 6.8);
      ctx.fillStyle = `rgba(255, 28, 52, ${demonGlint})`;
      ctx.fillRect(Math.round(px + baseW * 0.52), Math.round(py + baseH * 0.16), 3, 3);
      for (let i = 0; i < 3; i++) {
        const p = (animTime * 1.5 + i * 0.33) % 1;
        const sx = px + baseW * (0.48 + i * 0.14) + Math.sin(animTime * 4.5 + i) * 4;
        const sy = py + baseH * 0.44 - p * 26 * extraScale;
        ctx.fillStyle = i === 0 ? `rgba(220, 26, 54, ${(1 - p) * 0.72})` : `rgba(18, 10, 24, ${(1 - p) * 0.85})`;
        ctx.fillRect(Math.round(sx), Math.round(sy), 3, 3);
      }
    } else if (id === 'bolt') {
      // Deadlocked Headless Ghost Shadow (死机无头鬼影): Rising pitch-black shadow mist + crimson control thread shimmer!
      const threadPulse = 0.55 + 0.45 * Math.sin(animTime * 6.4);
      ctx.fillStyle = `rgba(235, 32, 58, ${threadPulse})`;
      ctx.fillRect(Math.round(px + baseW * 0.56), Math.round(py + baseH * 0.28), 2, 5);
      for (let i = 0; i < 4; i++) {
        const p = (animTime * 1.5 + i * 0.25) % 1;
        const wx = px + baseW * (0.28 + i * 0.16) + Math.sin(animTime * 4 + i) * 3;
        const wy = py + baseH * 0.72 - p * 32 * extraScale;
        ctx.fillStyle = i === 1 ? `rgba(225, 34, 58, ${(1 - p) * 0.68})` : `rgba(14, 10, 22, ${(1 - p) * 0.85})`;
        ctx.fillRect(Math.round(wx), Math.round(wy), 3, 4);
      }
    }
    ctx.restore();
  }

  if (pose === 'attack') {
    ctx.globalCompositeOperation = 'lighter';
    const flashX = px + 6;
    const flashY = py + baseH * 0.33;
    const grad = ctx.createRadialGradient(flashX, flashY, 2, flashX, flashY, 22 * extraScale);
    if (id === 'lin') {
      grad.addColorStop(0, 'rgba(220, 255, 250, 0.92)');
      grad.addColorStop(0.55, 'rgba(92, 224, 212, 0.52)');
      grad.addColorStop(1, 'rgba(92, 224, 212, 0)');
    } else if (id === 'rex') {
      grad.addColorStop(0, 'rgba(255, 190, 210, 0.90)');
      grad.addColorStop(0.55, 'rgba(215, 26, 68, 0.56)');
      grad.addColorStop(1, 'rgba(120, 12, 48, 0)');
    } else {
      grad.addColorStop(0, 'rgba(255, 215, 220, 0.94)');
      grad.addColorStop(0.55, 'rgba(255, 32, 58, 0.58)');
      grad.addColorStop(1, 'rgba(220, 18, 42, 0)');
    }
    ctx.fillStyle = grad;
    ctx.fillRect(flashX - 22, flashY - 22, 44, 44);
  }

  ctx.restore();
}

/**
 * Modular Manifest-Driven Tank Side-View Renderer with Headlight Cones, Exhaust Smoke,
 * Recoil Suspension Pitch, and Haunted Window Micro-Animations!
 */
export function drawTankSideView(
  ctx: CanvasRenderingContext2D,
  tank: TankState,
  x: number,
  y: number,
  animTime: number,
  recoilPx = 0,
  seOpen = false,
  scaleOverride?: number,
  battleFx = false
): void {
  const cfg = TANK_VISUAL_MANIFEST[tank.visualId] ?? TANK_VISUAL_MANIFEST.azure_wolf;
  const hull = spriteBank.get(cfg.hullAsset) ?? spriteBank.get('tank_hull_wolf');
  const sc = scaleOverride ?? cfg.scale;
  const idleRumble = Math.sin(animTime * 18 + (tank.visualId === 'sand_bison' ? 1.7 : 0)) * 0.6;

  ctx.save();
  ctx.imageSmoothingEnabled = false;
  ctx.translate(Math.round(x + recoilPx), Math.round(y + idleRumble));
  ctx.scale(sc, sc);

  // Ground shadow + subtle wet asphalt reflection
  ctx.fillStyle = 'rgba(0, 0, 0, 0.52)';
  ctx.beginPath();
  ctx.ellipse(126, 121, 108, 11, 0, 0, Math.PI * 2);
  ctx.fill();

  if (battleFx && hull) {
    ctx.save();
    ctx.globalAlpha = 0.13;
    ctx.translate(0, 122);
    ctx.scale(1, -0.22);
    ctx.filter = 'brightness(0.4)';
    ctx.drawImage(hull, 0, -120);
    ctx.restore();
  }

  // Volumetric Headlight Fog Cone (cutting leftward through Dachang mist!)
  if (battleFx) {
    const busFlicker = tank.visualId === 'sand_bison' && Math.sin(animTime * 19) > 0.91 ? 0.25 : 1.0;
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    const lx = tank.visualId === 'azure_wolf' ? 32 : 16;
    const ly = tank.visualId === 'azure_wolf' ? 78 : 96;
    const beamGrad = ctx.createLinearGradient(lx, ly, lx - 135, ly + 18);
    const beamCol =
      tank.visualId === 'sand_bison'
        ? `rgba(255, 90, 75, ${0.26 * busFlicker})`
        : tank.visualId === 'red_wasp'
          ? 'rgba(255, 210, 120, 0.24)'
          : 'rgba(255, 232, 145, 0.26)';
    beamGrad.addColorStop(0, beamCol);
    beamGrad.addColorStop(1, 'rgba(255, 220, 140, 0)');
    ctx.fillStyle = beamGrad;
    ctx.beginPath();
    ctx.moveTo(lx, ly - 5);
    ctx.lineTo(lx - 135, ly - 24);
    ctx.lineTo(lx - 135, ly + 30);
    ctx.lineTo(lx, ly + 7);
    ctx.closePath();
    ctx.fill();
    ctx.restore();

    // Animated Exhaust Smoke Puffs rising from rear tailpipe / stacks!
    const exOriginX = tank.visualId === 'azure_wolf' ? 236 : tank.visualId === 'sand_bison' ? 252 : 226;
    const exOriginY = tank.visualId === 'azure_wolf' ? 52 : tank.visualId === 'sand_bison' ? 110 : 104;
    for (let i = 0; i < 4; i++) {
      const p = (animTime * 1.6 + i * 0.25) % 1;
      const ex = exOriginX + p * 26 + Math.sin(animTime * 5 + i) * 3;
      const ey = exOriginY - p * 28;
      const rad = 3 + p * 6;
      ctx.fillStyle =
        tank.visualId === 'sand_bison'
          ? `rgba(38, 86, 92, ${(1 - p) * 0.45})`
          : `rgba(68, 72, 86, ${(1 - p) * 0.42})`;
      ctx.beginPath();
      ctx.arc(ex, ey, rad, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  // Hydraulic suspension nose-up pitch around rear axle when firing main cannon!
  ctx.save();
  if (recoilPx > 0.4) {
    ctx.translate(185, 114);
    ctx.rotate(Math.min(0.09, recoilPx * 0.0042));
    ctx.translate(-185, -114);
  }

  const pFilter = getPaintFilter(tank.paintId);
  if (pFilter !== 'none') ctx.filter = pFilter;

  // 1. Main Cannon (independent recoil slide into mantlet!)
  if (tank.mainGun) {
    const isHeavy = tank.mainGun.atk >= 250;
    const gunImg = spriteBank.get(isHeavy ? 'tank_cannon_heavy' : 'tank_cannon_std');
    const off = isHeavy ? cfg.heavyGunOffset : cfg.mainGunOffset;
    const barrelKick = Math.min(20, recoilPx * 1.65);
    if (gunImg) {
      ctx.drawImage(gunImg, Math.round(off.x + barrelKick), Math.round(off.y));
    }
  }

  // 2. Hull
  if (hull) {
    ctx.drawImage(hull, 0, 0);
  }

  // Subtle wheel-rim rotation glint & haunted window blinking eyes in battle!
  if (battleFx) {
    ctx.filter = 'none';
    const wheelSpin = Math.floor(animTime * 8) % 3;
    if (tank.visualId === 'azure_wolf') {
      ctx.fillStyle = 'rgba(255, 244, 170, 0.55)';
      for (let wi = 0; wi < 5; wi++) {
        ctx.fillRect(78 + wi * 26 + wheelSpin, 108, 2, 2);
      }
    } else if (tank.visualId === 'sand_bison' && Math.sin(animTime * 2.7) > -0.35) {
      // Blinking eerie red ghost eyes inside Bus 4444 windows!
      ctx.fillStyle = '#ff283c';
      ctx.fillRect(92, 68, 2, 2);
      ctx.fillRect(184, 69, 2, 2);
    } else if (tank.visualId === 'red_wasp') {
      // Pulsing red TAXI roof lamp glow
      const glowA = 0.35 + 0.3 * Math.sin(animTime * 6.5);
      ctx.fillStyle = `rgba(255, 42, 58, ${glowA})`;
      ctx.fillRect(104, 48, 22, 6);
    }
  }

  // 3. Sub-Weapon Vulcan
  if (tank.subGun) {
    const vulcan = spriteBank.get('tank_vulcan');
    if (vulcan) {
      ctx.drawImage(vulcan, Math.round(cfg.subGunOffset.x), Math.round(cfg.subGunOffset.y));
    }
  }

  // 4. S-E Roof Pod
  if (tank.se) {
    const sePod = spriteBank.get('tank_se_pod');
    if (sePod) {
      ctx.save();
      ctx.translate(Math.round(cfg.sePodOffset.x), Math.round(cfg.sePodOffset.y));
      if (seOpen) ctx.rotate(-0.14);
      ctx.drawImage(sePod, 0, 0);
      ctx.restore();
    }
  }
  ctx.restore();

  // Optional F2 Dev Inspector Anchor Crosshairs!
  if (showAnchorGizmos) {
    const drawCross = (gx: number, gy: number, col: string, tag: string) => {
      ctx.strokeStyle = col;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(gx - 8, gy);
      ctx.lineTo(gx + 8, gy);
      ctx.moveTo(gx, gy - 8);
      ctx.lineTo(gx, gy + 8);
      ctx.stroke();
      ctx.fillStyle = col;
      ctx.font = 'bold 11px monospace';
      ctx.fillText(tag, gx + 4, gy - 4);
    };
    drawCross(cfg.muzzleOffset.x, cfg.muzzleOffset.y, '#ff5242', 'MUZZLE');
    drawCross(cfg.mainGunOffset.x, cfg.mainGunOffset.y, '#ffe266', 'MAIN');
    drawCross(cfg.subGunOffset.x, cfg.subGunOffset.y, '#5df29b', 'SUB');
    drawCross(cfg.sePodOffset.x, cfg.sePodOffset.y, '#5ce6ff', 'S-E');
  }

  ctx.restore();
}

export function drawEnemySprite(
  ctx: CanvasRenderingContext2D,
  spriteId: string,
  x: number,
  y: number,
  animTime: number,
  hurtFlash: boolean,
  extraScale = 1,
  battleFx = false
): void {
  const assetId = `enemy_${spriteId}`;
  const img = spriteBank.get(assetId);
  const px = Math.round(x);
  const py = Math.round(y);

  ctx.save();
  ctx.imageSmoothingEnabled = false;
  if (img) {
    const sc = (SPRITE_MANIFEST[assetId]?.scale ?? 1) * extraScale;
    const dw = img.width * sc;
    const dh = img.height * sc;
    const phase = (x * 0.03 + y * 0.02) % 6.28;

    // Animated Cursed Shadow Miasma Pool beneath enemy!
    const isCyanGhost = spriteId === 'kronos_boss' || spriteId === 'boom_crawler';
    ctx.fillStyle = isCyanGhost ? 'rgba(10, 38, 44, 0.68)' : 'rgba(16, 10, 22, 0.65)';
    const poolRx = dw * (0.42 + 0.04 * Math.sin(animTime * 3.8 + phase));
    ctx.beginPath();
    ctx.ellipse(px + dw * 0.48, py + dh - 4, poolRx, 9 * extraScale, 0, 0, Math.PI * 2);
    ctx.fill();

    if (battleFx) {
      // Writhing shadow tendrils & rising curse miasma wisps!
      ctx.strokeStyle = isCyanGhost ? 'rgba(46, 224, 204, 0.45)' : 'rgba(210, 42, 64, 0.38)';
      ctx.lineWidth = 1.6;
      for (let k = -2; k <= 2; k++) {
        const tx = px + dw * 0.48 + k * dw * 0.14;
        const ty = py + dh - 4;
        const reach = Math.sin(animTime * 4.5 + k * 1.3 + phase) * 8;
        ctx.beginPath();
        ctx.moveTo(tx, ty);
        ctx.lineTo(tx + reach, ty - 6 - Math.abs(reach) * 0.5);
        ctx.stroke();
      }
    }

    ctx.save();
    if (hurtFlash) {
      ctx.filter = 'brightness(2.5) contrast(1.3)';
    }
    const leanPx = hurtFlash ? -8 * extraScale : 0;
    const swayPx = (spriteId === 'kronos_boss' ? 2.4 : 1.8) * extraScale;
    drawLivingSlicedImage(ctx, img, px, py, dw, dh, animTime, phase, leanPx, swayPx, battleFx);
    ctx.restore();

    if (battleFx) {
      // Rising spectral curse embers off ghost body!
      for (let i = 0; i < 4; i++) {
        const p = (animTime * 1.2 + i * 0.25 + phase * 0.1) % 1;
        const wx = px + dw * (0.2 + i * 0.2) + Math.sin(animTime * 3 + i) * 5;
        const wy = py + dh * 0.65 - p * 34 * extraScale;
        ctx.fillStyle = isCyanGhost
          ? `rgba(72, 242, 222, ${(1 - p) * 0.65})`
          : `rgba(185, 195, 215, ${(1 - p) * 0.55})`;
        ctx.fillRect(Math.round(wx), Math.round(wy), 2, 3);
      }
    }
  }
  ctx.restore();
}

export function drawCutInBanner(
  ctx: CanvasRenderingContext2D,
  who: CharacterId,
  title: string,
  progress: number
): void {
  const y = 112;
  const h = 96;
  ctx.save();

  const accent = who === 'kain' ? '#ff5947' : who === 'lin' ? '#5de8d8' : '#d9385a';
  const bg = ctx.createLinearGradient(0, y, 960, y + h);
  bg.addColorStop(0, 'rgba(12, 16, 30, 0.95)');
  bg.addColorStop(0.6, who === 'kain' ? 'rgba(68, 22, 28, 0.94)' : who === 'lin' ? 'rgba(18, 52, 56, 0.94)' : 'rgba(48, 14, 34, 0.94)');
  bg.addColorStop(1, 'rgba(12, 16, 30, 0.95)');
  ctx.fillStyle = bg;
  ctx.fillRect(0, y, 960, h);

  ctx.fillStyle = accent;
  ctx.fillRect(0, y, 960, 3);
  ctx.fillRect(0, y + h - 3, 960, 3);

  ctx.fillStyle = 'rgba(255, 255, 255, 0.16)';
  for (let i = 0; i < 12; i++) {
    const lx = ((i * 137 - progress * 980) % 1040 + 1040) % 1040 - 80;
    ctx.fillRect(lx, y + 8 + i * 7, 120, 2);
  }

  const portrait = spriteBank.get(`battle_${who}`);
  if (portrait) {
    ctx.save();
    ctx.beginPath();
    ctx.rect(54, y + 3, 180, h - 6);
    ctx.clip();
    ctx.imageSmoothingEnabled = false;
    ctx.drawImage(portrait, 74, y - 6, portrait.width * 1.45, portrait.height * 1.45);
    ctx.restore();
  }

  ctx.font = 'bold 26px "Microsoft YaHei", sans-serif';
  ctx.fillStyle = '#120e16';
  ctx.fillText(title, 258, y + 60);
  ctx.fillStyle = '#fff5d6';
  ctx.fillText(title, 256, y + 58);
  ctx.restore();
}
