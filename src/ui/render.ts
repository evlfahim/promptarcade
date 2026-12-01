import type { GameState } from '../core/types';

/** Pure canvas renderer: draws avatar + enemies from GameState. No DOM events. */
export function drawScene(canvas: HTMLCanvasElement, state: GameState): void {
  const ctx = canvas.getContext('2d');
  if (!ctx) return;
  const W = canvas.width;
  const H = canvas.height;

  // background
  ctx.fillStyle = '#060a06';
  ctx.fillRect(0, 0, W, H);

  // grid floor
  ctx.strokeStyle = 'rgba(26, 92, 42, 0.35)';
  ctx.lineWidth = 1;
  for (let x = 0; x < W; x += 40) {
    ctx.beginPath(); ctx.moveTo(x, H * 0.55); ctx.lineTo(x, H); ctx.stroke();
  }
  ctx.beginPath(); ctx.moveTo(0, H * 0.55); ctx.lineTo(W, H * 0.55); ctx.stroke();

  const groundY = H * 0.72;

  // avatar (left)
  const ax = W * 0.18;
  drawAvatar(ctx, ax, groundY, state);

  // enemies (right side)
  const living = state.enemies.filter((e) => e.hp > 0);
  const n = living.length;
  living.forEach((enemy, i) => {
    const ex = W * 0.55 + (n === 1 ? W * 0.12 : (i / (n - 1 || 1)) * W * 0.32);
    const ey = groundY - (i % 2) * 26;
    drawEnemy(ctx, ex, ey, enemy.kind, enemy.hp, enemy.maxHp);
  });

  // turn counter
  ctx.fillStyle = '#1a5c2a';
  ctx.font = '10px monospace';
  ctx.fillText(`TURN ${state.turn}`, 8, 14);
}

function drawAvatar(ctx: CanvasRenderingContext2D, x: number, y: number, state: GameState): void {
  const hpFrac = state.avatar.hp / state.avatar.maxHp;
  // body
  ctx.fillStyle = '#33ff66';
  ctx.shadowColor = '#33ff66';
  ctx.shadowBlur = 12;
  ctx.beginPath();
  ctx.arc(x, y - 26, 14, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillRect(x - 10, y - 14, 20, 22);
  ctx.shadowBlur = 0;
  // hp bar
  ctx.fillStyle = '#08130a';
  ctx.fillRect(x - 30, y + 12, 60, 6);
  ctx.fillStyle = hpFrac > 0.4 ? '#33ff66' : '#ff4444';
  ctx.fillRect(x - 30, y + 12, 60 * Math.max(0, hpFrac), 6);
  ctx.strokeStyle = '#1a5c2a';
  ctx.strokeRect(x - 30, y + 12, 60, 6);
}

function drawEnemy(
  ctx: CanvasRenderingContext2D,
  x: number, y: number,
  kind: string, hp: number, maxHp: number,
): void {
  const colors: Record<string, string> = {
    drone: '#33e0ff',
    sentinel: '#ffb000',
    wisp: '#c77dff',
    brute: '#ff4444',
  };
  const color = colors[kind] ?? '#33ff66';
  ctx.fillStyle = color;
  ctx.shadowColor = color;
  ctx.shadowBlur = 10;
  if (kind === 'drone') {
    ctx.beginPath(); ctx.arc(x, y - 22, 12, 0, Math.PI * 2); ctx.fill();
    ctx.fillRect(x - 2, y - 10, 4, 10);
  } else if (kind === 'sentinel') {
    ctx.fillRect(x - 12, y - 38, 24, 38);
  } else if (kind === 'wisp') {
    ctx.beginPath();
    ctx.moveTo(x, y - 40); ctx.lineTo(x + 12, y - 8); ctx.lineTo(x - 12, y - 8); ctx.closePath();
    ctx.fill();
  } else {
    ctx.fillRect(x - 16, y - 34, 32, 34);
    ctx.fillRect(x - 8, y - 44, 16, 10);
  }
  ctx.shadowBlur = 0;
  // hp bar
  const frac = Math.max(0, hp / maxHp);
  ctx.fillStyle = '#08130a';
  ctx.fillRect(x - 24, y + 12, 48, 5);
  ctx.fillStyle = color;
  ctx.fillRect(x - 24, y + 12, 48 * frac, 5);
}
