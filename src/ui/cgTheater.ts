// Full-Screen Animated Event CG Theater (Ken Burns + Live Particle FX + Subtitles)
// & 8-Slot Chapter 1 CG Archive Gallery (960x540)

import { CG_ARCHIVE, getCgEntry } from '../data/cgCatalog.ts';
import { getAssetImage } from '../gfx/sprites.ts';
import { SCREEN_H, SCREEN_W, drawWindow, fitTextPx, wrapLinesPx } from './uiDraw.ts';

export function renderFullScreenCgScene(
  ctx: CanvasRenderingContext2D,
  cgId: string,
  elapsed: number,
  lineIdx: number,
  customLines?: string[],
  isGalleryReplay = false
): void {
  const entry = getCgEntry(cgId) ?? CG_ARCHIVE[0];
  const lines = customLines && customLines.length > 0 ? customLines : entry.galleryLines;
  const clampedIdx = Math.max(0, Math.min(lines.length - 1, lineIdx));
  const curText = lines[clampedIdx] ?? '';

  ctx.save();
  ctx.fillStyle = '#05060a';
  ctx.fillRect(0, 0, SCREEN_W, SCREEN_H);

  // 1. Ken Burns Smooth Camera Pan & Zoom Interpolation!
  const img = getAssetImage(entry.assetId);
  const tPan = Math.min(1, elapsed / 7.5);
  const smooth = tPan * tPan * (3 - 2 * tPan);
  const breath = Math.sin(elapsed * 0.85) * 0.008;
  const scale = entry.panFrom.scale + (entry.panTo.scale - entry.panFrom.scale) * smooth + breath;
  const offX = entry.panFrom.x + (entry.panTo.x - entry.panFrom.x) * smooth + Math.sin(elapsed * 0.55) * 3;
  const offY = entry.panFrom.y + (entry.panTo.y - entry.panFrom.y) * smooth + Math.cos(elapsed * 0.45) * 2;

  if (img) {
    ctx.save();
    ctx.imageSmoothingEnabled = true;
    const dw = SCREEN_W * scale;
    const dh = SCREEN_H * scale;
    const dx = (SCREEN_W - dw) * 0.5 + offX;
    const dy = (SCREEN_H - dh) * 0.5 + offY;
    ctx.drawImage(img, dx, dy, dw, dh);
    ctx.restore();
  }

  // 2. Live Atmospheric Shader & Particle Overlay per CG Theme!
  ctx.save();
  if (entry.fx === 'crimson') {
    const pulse = 0.12 + 0.08 * Math.sin(elapsed * 3.4);
    const rg = ctx.createRadialGradient(SCREEN_W * 0.52, SCREEN_H * 0.36, 30, SCREEN_W * 0.52, SCREEN_H * 0.42, 540);
    rg.addColorStop(0, `rgba(255, 38, 62, ${pulse})`);
    rg.addColorStop(0.65, `rgba(180, 14, 34, ${pulse * 0.45})`);
    rg.addColorStop(1, 'rgba(8, 4, 10, 0.35)');
    ctx.fillStyle = rg;
    ctx.fillRect(0, 0, SCREEN_W, SCREEN_H);

    // Rising Crimson Ghost-Domain Embers
    for (let i = 0; i < 28; i++) {
      const px = ((i * 97 + elapsed * (22 + (i % 5) * 9)) % (SCREEN_W + 40)) - 20;
      const py = SCREEN_H - ((i * 61 + elapsed * (34 + (i % 4) * 12)) % (SCREEN_H + 30));
      const a = 0.35 + 0.45 * Math.sin(elapsed * 4 + i);
      ctx.fillStyle = i % 3 === 0 ? `rgba(255, 210, 140, ${a})` : `rgba(255, 52, 74, ${a})`;
      const sz = i % 4 === 0 ? 3 : 2;
      ctx.fillRect(Math.round(px), Math.round(py), sz, sz);
    }
  } else if (entry.fx === 'candle') {
    const flicker = 0.14 + 0.06 * Math.sin(elapsed * 9.2) + 0.04 * Math.cos(elapsed * 15.7);
    const cg = ctx.createRadialGradient(275, 195, 12, 340, 240, 480);
    cg.addColorStop(0, `rgba(255, 196, 98, ${flicker})`);
    cg.addColorStop(0.55, `rgba(195, 68, 32, ${flicker * 0.4})`);
    cg.addColorStop(1, 'rgba(6, 5, 8, 0.42)');
    ctx.fillStyle = cg;
    ctx.fillRect(0, 0, SCREEN_W, SCREEN_H);

    for (let i = 0; i < 20; i++) {
      const px = ((i * 83 + Math.sin(elapsed * 1.4 + i) * 26) + SCREEN_W) % SCREEN_W;
      const py = SCREEN_H - ((i * 53 + elapsed * 18) % SCREEN_H);
      ctx.fillStyle = i % 2 === 0 ? 'rgba(255, 208, 120, 0.45)' : 'rgba(28, 18, 18, 0.65)';
      ctx.fillRect(Math.round(px), Math.round(py), 2, 2);
    }
  } else if (entry.fx === 'mist') {
    // Drifting Eerie Cyan-Grey Mist Veils
    for (let b = 0; b < 4; b++) {
      const mx = ((elapsed * (26 + b * 8) + b * 290) % (SCREEN_W + 420)) - 380;
      const my = 250 + b * 42 + Math.sin(elapsed * 1.2 + b) * 8;
      const mg = ctx.createLinearGradient(mx, my, mx + 400, my);
      mg.addColorStop(0, 'rgba(32, 168, 165, 0)');
      mg.addColorStop(0.5, 'rgba(58, 198, 192, 0.14)');
      mg.addColorStop(1, 'rgba(32, 168, 165, 0)');
      ctx.fillStyle = mg;
      ctx.fillRect(mx, my, 400, 56);
    }
    for (let i = 0; i < 22; i++) {
      const px = (i * 79 + elapsed * 28) % SCREEN_W;
      const py = 90 + ((i * 47 + Math.sin(elapsed * 1.6 + i) * 18) % 340);
      ctx.fillStyle = 'rgba(155, 245, 235, 0.34)';
      ctx.fillRect(Math.round(px), Math.round(py), 2, 2);
    }
  } else if (entry.fx === 'sparks') {
    // Slanted Rain + Flying Golden Gatling Sparks!
    ctx.strokeStyle = 'rgba(170, 205, 235, 0.22)';
    ctx.lineWidth = 1;
    for (let r = 0; r < 26; r++) {
      const rx = ((r * 73 - elapsed * 190) % SCREEN_W + SCREEN_W) % SCREEN_W;
      const ry = (r * 59 + elapsed * 460) % SCREEN_H;
      ctx.beginPath();
      ctx.moveTo(rx, ry);
      ctx.lineTo(rx - 6, ry + 16);
      ctx.stroke();
    }
    for (let s = 0; s < 24; s++) {
      const sx = ((s * 67 + elapsed * (95 + (s % 4) * 35)) % SCREEN_W);
      const sy = SCREEN_H - ((s * 53 + elapsed * 64) % SCREEN_H);
      ctx.fillStyle = s % 2 === 0 ? 'rgba(255, 232, 110, 0.82)' : 'rgba(255, 92, 56, 0.72)';
      ctx.fillRect(Math.round(sx), Math.round(sy), 3, 2);
    }
  } else if (entry.fx === 'mirror') {
    // Cyan Mirror Ripples + Crimson Ghost-Eye Lightning Flash!
    const ringR = 40 + ((elapsed * 68) % 240);
    const ringA = Math.max(0, 0.42 * (1 - ringR / 280));
    ctx.strokeStyle = `rgba(92, 248, 235, ${ringA})`;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(335, 295, ringR, 0, Math.PI * 2);
    ctx.stroke();

    if (Math.sin(elapsed * 7.5) > 0.86) {
      ctx.fillStyle = 'rgba(255, 38, 66, 0.14)';
      ctx.fillRect(0, 0, SCREEN_W, SCREEN_H);
    }
  }
  ctx.restore();

  // 3. Cinematic Top & Bottom Letterbox Bars!
  const topBar = ctx.createLinearGradient(0, 0, 0, 62);
  topBar.addColorStop(0, 'rgba(4, 6, 12, 0.92)');
  topBar.addColorStop(0.75, 'rgba(4, 6, 12, 0.72)');
  topBar.addColorStop(1, 'rgba(4, 6, 12, 0)');
  ctx.fillStyle = topBar;
  ctx.fillRect(0, 0, SCREEN_W, 62);

  ctx.fillStyle = 'rgba(218, 168, 64, 0.75)';
  ctx.fillRect(28, 40, SCREEN_W - 56, 1);

  ctx.font = 'bold 13px monospace';
  ctx.fillStyle = '#ff5c6c';
  ctx.fillText(`[${entry.code}]`, 30, 28);
  ctx.font = 'bold 14px "Microsoft YaHei", sans-serif';
  ctx.fillStyle = '#ffd875';
  ctx.fillText(`${entry.actLabel}  —  ${entry.title}`, 92, 28);

  ctx.font = '12px "Microsoft YaHei", sans-serif';
  ctx.fillStyle = '#a8b6d1';
  const skipHint = isGalleryReplay
    ? `画廊鉴赏 (${clampedIdx + 1}/${lines.length}) · [Z/点击 下一页] [Esc/Shift 退出]`
    : `剧情演出 (${clampedIdx + 1}/${lines.length}) · [Shift 跳过]`;
  const hw = ctx.measureText(skipHint).width;
  ctx.fillText(skipHint, SCREEN_W - 30 - hw, 28);

  // Bottom Cinema Subtitle Panel
  const botGrad = ctx.createLinearGradient(0, 388, 0, SCREEN_H);
  botGrad.addColorStop(0, 'rgba(4, 6, 12, 0)');
  botGrad.addColorStop(0.24, 'rgba(6, 8, 16, 0.88)');
  botGrad.addColorStop(1, 'rgba(4, 5, 10, 0.97)');
  ctx.fillStyle = botGrad;
  ctx.fillRect(0, 388, SCREEN_W, SCREEN_H - 388);

  ctx.strokeStyle = 'rgba(218, 168, 64, 0.65)';
  ctx.lineWidth = 1.2;
  ctx.strokeRect(36, 418, SCREEN_W - 72, 104);

  ctx.font = '16px "Microsoft YaHei", sans-serif';
  ctx.fillStyle = '#f7f2e6';
  const wrapped = wrapLinesPx(ctx, curText, SCREEN_W - 124);
  wrapped.slice(0, 3).forEach((ln, idx) => {
    ctx.fillStyle = '#08090f';
    ctx.fillText(ln, 61, 451 + idx * 26);
    ctx.fillStyle = '#f7f2e6';
    ctx.fillText(ln, 60, 450 + idx * 26);
  });

  if (Math.floor(elapsed * 3.2) % 2 === 0) {
    ctx.font = 'bold 13px "Microsoft YaHei", sans-serif';
    ctx.fillStyle = '#ffe275';
    ctx.fillText(clampedIdx + 1 < lines.length ? '▼ 下一页' : '▼ 继续', SCREEN_W - 112, 510);
  }

  // Smooth fade-in on initial open!
  if (elapsed < 0.45) {
    ctx.fillStyle = `rgba(0, 0, 0, ${1 - elapsed / 0.45})`;
    ctx.fillRect(0, 0, SCREEN_W, SCREEN_H);
  }

  ctx.restore();
}

export function hitTestCgGalleryCard(cx: number, cy: number): number | 'back' | null {
  if (cx >= 808 && cx <= 936 && cy >= 16 && cy <= 50) {
    return 'back';
  }
  for (let i = 0; i < CG_ARCHIVE.length; i++) {
    const col = i % 4;
    const row = Math.floor(i / 4);
    const x = 32 + col * 228;
    const y = 74 + row * 176;
    if (cx >= x && cx <= x + 212 && cy >= y && cy <= y + 160) {
      return i;
    }
  }
  return null;
}

export function renderCgGalleryScreen(
  ctx: CanvasRenderingContext2D,
  unlockedIds: string[],
  cursorIdx: number,
  animTime: number
): void {
  const unlockedSet = new Set(unlockedIds);

  ctx.save();
  ctx.fillStyle = '#0b0e17';
  ctx.fillRect(0, 0, SCREEN_W, SCREEN_H);

  // Header
  drawWindow(ctx, 20, 12, 920, 48, 'gold');
  ctx.font = 'bold 18px "Microsoft YaHei", sans-serif';
  ctx.fillStyle = '#ffd875';
  ctx.fillText(
    `🎞 大昌市绝密灵异 CG 档案馆  （已收录 ${unlockedSet.size} / ${CG_ARCHIVE.length}）`,
    38,
    42
  );

  // Back button on top-right
  ctx.fillStyle = 'rgba(255, 92, 108, 0.18)';
  ctx.fillRect(812, 20, 112, 30);
  ctx.strokeStyle = '#ff6c7a';
  ctx.strokeRect(812, 20, 112, 30);
  ctx.font = 'bold 13px "Microsoft YaHei", sans-serif';
  ctx.fillStyle = '#ffd8de';
  ctx.fillText('返回 (Esc)', 834, 40);

  // 4 x 2 Grid of CG Cards
  for (let i = 0; i < CG_ARCHIVE.length; i++) {
    const entry = CG_ARCHIVE[i];
    const unlocked = unlockedSet.has(entry.id);
    const sel = i === cursorIdx;
    const col = i % 4;
    const row = Math.floor(i / 4);
    const x = 32 + col * 228;
    const y = 74 + row * 176;
    const w = 212;
    const h = 160;

    ctx.fillStyle = sel ? 'rgba(42, 36, 24, 0.96)' : 'rgba(16, 20, 32, 0.94)';
    ctx.fillRect(x, y, w, h);

    if (unlocked) {
      const img = getAssetImage(entry.assetId);
      if (img) {
        ctx.save();
        ctx.imageSmoothingEnabled = true;
        ctx.drawImage(img, x + 6, y + 6, w - 12, 112);
        ctx.restore();
      }
      ctx.fillStyle = 'rgba(8, 10, 18, 0.78)';
      ctx.fillRect(x + 8, y + 8, 52, 18);
      ctx.font = 'bold 11px monospace';
      ctx.fillStyle = '#ffe275';
      ctx.fillText(entry.code, x + 13, y + 21);

      ctx.font = 'bold 12px "Microsoft YaHei", sans-serif';
      ctx.fillStyle = sel ? '#fff3a8' : '#e6e0d2';
      ctx.fillText(fitTextPx(ctx, entry.title, w - 16), x + 8, y + 136);
      ctx.font = '11px "Microsoft YaHei", sans-serif';
      ctx.fillStyle = '#8fa4c4';
      ctx.fillText(fitTextPx(ctx, entry.actLabel, w - 16), x + 8, y + 152);
    } else {
      // Encrypted Locked Dossier Visual!
      ctx.fillStyle = '#121622';
      ctx.fillRect(x + 6, y + 6, w - 12, 112);
      ctx.strokeStyle = 'rgba(255, 72, 88, 0.35)';
      ctx.strokeRect(x + 12, y + 12, w - 24, 100);
      ctx.fillStyle = 'rgba(205, 42, 58, 0.85)';
      ctx.beginPath();
      ctx.arc(x + w / 2, y + 54, 16, 0, Math.PI * 2);
      ctx.fill();
      ctx.font = 'bold 13px "Microsoft YaHei", sans-serif';
      ctx.fillStyle = '#fff0f2';
      ctx.fillText('绝密', x + w / 2 - 13, y + 59);
      ctx.font = '11px "Microsoft YaHei", sans-serif';
      ctx.fillStyle = '#7e8da8';
      ctx.fillText(`${entry.code} · 尚未解锁档案`, x + 50, y + 94);

      ctx.font = 'bold 12px "Microsoft YaHei", sans-serif';
      ctx.fillStyle = '#6f7c96';
      ctx.fillText('【？？？？？】', x + 8, y + 136);
      ctx.font = '11px "Microsoft YaHei", sans-serif';
      ctx.fillStyle = '#5c6880';
      ctx.fillText(fitTextPx(ctx, `解锁线索：${entry.actLabel}`, w - 16), x + 8, y + 152);
    }

    ctx.lineWidth = sel ? 2.5 : 1.2;
    ctx.strokeStyle = sel
      ? Math.floor(animTime * 5) % 2 === 0
        ? '#ffe885'
        : '#ff9d52'
      : unlocked
        ? '#8c7032'
        : '#2f384d';
    ctx.strokeRect(x, y, w, h);
  }

  // Bottom Detail Box for Selected CG
  const selEntry = CG_ARCHIVE[cursorIdx] ?? CG_ARCHIVE[0];
  const selUnlocked = unlockedSet.has(selEntry.id);
  drawWindow(ctx, 20, 434, 920, 94, 'blue');
  ctx.font = 'bold 15px "Microsoft YaHei", sans-serif';
  ctx.fillStyle = selUnlocked ? '#ffd875' : '#9aa8c2';
  ctx.fillText(
    selUnlocked
      ? `▶ [${selEntry.code}] ${selEntry.actLabel} · ${selEntry.title}   （按 Z / Enter / 点击卡片 全屏动态回放）`
      : `🔒 [${selEntry.code}] 总部封存灵异记录 — 推进剧情至【${selEntry.actLabel}】即可自动收录！`,
    40,
    464
  );
  ctx.font = '14px "Microsoft YaHei", sans-serif';
  ctx.fillStyle = '#dcd6c8';
  const descText = selUnlocked
    ? selEntry.summary
    : '该历史节点尚未观测。完成对应主线副本或调查关键灵异遗物后，将解锁高清全屏动态插画与原著纪事。';
  ctx.fillText(fitTextPx(ctx, descText, 876), 40, 496);

  ctx.restore();
}
