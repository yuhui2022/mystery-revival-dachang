// HD-2D Modern Pixel RPG Window, Metallic Gauge, and Sharp Typography Helpers (960x540)

export const SCREEN_W = 960;
export const SCREEN_H = 540;

export function drawWindow(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  accent: 'blue' | 'rust' | 'gold' = 'blue'
): void {
  ctx.save();
  // Drop shadow
  ctx.fillStyle = 'rgba(0, 0, 0, 0.45)';
  ctx.fillRect(x + 4, y + 5, w, h);

  const grad = ctx.createLinearGradient(x, y, x, y + h);
  if (accent === 'rust') {
    grad.addColorStop(0, 'rgba(54, 24, 28, 0.94)');
    grad.addColorStop(1, 'rgba(22, 12, 16, 0.96)');
  } else if (accent === 'gold') {
    grad.addColorStop(0, 'rgba(46, 36, 22, 0.94)');
    grad.addColorStop(1, 'rgba(20, 16, 12, 0.96)');
  } else {
    grad.addColorStop(0, 'rgba(22, 32, 54, 0.94)');
    grad.addColorStop(1, 'rgba(11, 15, 28, 0.96)');
  }
  ctx.fillStyle = grad;
  ctx.fillRect(x, y, w, h);

  // Subtle top sheen
  ctx.fillStyle = 'rgba(255, 255, 255, 0.04)';
  ctx.fillRect(x + 3, y + 3, w - 6, Math.min(22, h * 0.25));

  // Double metallic frame
  ctx.strokeStyle = '#090a10';
  ctx.lineWidth = 2;
  ctx.strokeRect(x + 1, y + 1, w - 2, h - 2);

  ctx.strokeStyle =
    accent === 'gold' ? '#e2b45a' : accent === 'rust' ? '#df6b52' : '#7a98c7';
  ctx.lineWidth = 1.5;
  ctx.strokeRect(x + 3, y + 3, w - 6, h - 6);

  ctx.strokeStyle = 'rgba(255, 255, 255, 0.12)';
  ctx.lineWidth = 1;
  ctx.strokeRect(x + 5, y + 5, w - 10, h - 10);

  // Corner brass rivets
  const rivet = accent === 'rust' ? '#ff9d78' : '#f5d98e';
  ctx.fillStyle = rivet;
  ctx.fillRect(x + 5, y + 5, 3, 3);
  ctx.fillRect(x + w - 8, y + 5, 3, 3);
  ctx.fillRect(x + 5, y + h - 8, 3, 3);
  ctx.fillRect(x + w - 8, y + h - 8, 3, 3);
  ctx.restore();
}

export function drawGauge(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  cur: number,
  max: number,
  color: string,
  colorHi?: string
): void {
  ctx.save();
  ctx.fillStyle = '#0c0e15';
  ctx.fillRect(x, y, w, h);
  const ratio = max > 0 ? Math.max(0, Math.min(1, cur / max)) : 0;
  const fillW = Math.round((w - 2) * ratio);
  if (fillW > 0) {
    const g = ctx.createLinearGradient(x, y, x, y + h);
    g.addColorStop(0, colorHi ?? '#ffffff');
    g.addColorStop(0.35, color);
    g.addColorStop(1, color);
    ctx.fillStyle = g;
    ctx.fillRect(x + 1, y + 1, fillW, h - 2);
  }
  ctx.strokeStyle = '#505c78';
  ctx.lineWidth = 1;
  ctx.strokeRect(x + 0.5, y + 0.5, w - 1, h - 1);
  ctx.restore();
}

const NO_LINE_START = new Set(['，', '。', '！', '？', '、', '”', '）', '】', '…']);

export function wrapLinesPx(
  ctx: CanvasRenderingContext2D,
  text: string,
  maxWidthPx: number
): string[] {
  const out: string[] = [];
  for (const para of text.split('\n')) {
    let buf = '';
    for (const ch of para) {
      const cand = buf + ch;
      if (ctx.measureText(cand).width > maxWidthPx && buf.length > 0 && !NO_LINE_START.has(ch)) {
        out.push(buf);
        buf = ch;
      } else {
        buf = cand;
      }
    }
    if (buf.length > 0) out.push(buf);
  }
  return out;
}

export function fitTextPx(
  ctx: CanvasRenderingContext2D,
  text: string,
  maxWidthPx: number
): string {
  if (ctx.measureText(text).width <= maxWidthPx) return text;
  let out = text;
  while (out.length > 1 && ctx.measureText(out + '…').width > maxWidthPx) {
    out = out.slice(0, -1);
  }
  return out + '…';
}
