import { memo, useEffect, useRef } from 'react';
import {
  BOARD_PX,
  CELL_SIZE,
  FloatingText,
  FoodItem,
  GRID_SIZE,
  MovingObstacle,
  Particle,
  Point,
  Ripple,
} from '../game/types';

export interface RenderState {
  snake: Point[];
  prevSnake: Point[];
  direction: Point;
  food: FoodItem | null;
  bonusFood: FoodItem | null;
  walls: Point[];
  obstacles: MovingObstacle[];
  portal: Point | null;
  portalUnlocked: boolean;
  wrapAround: boolean;
  showGrid: boolean;
  frostActive: boolean;
  ripples: Ripple[];
  particles: Particle[];
  floatingTexts: FloatingText[];
  interp: number; // 0..1 interpolation between prevSnake and snake
}

interface SnakeCanvasProps {
  renderStateRef: React.MutableRefObject<RenderState>;
  onSwipe?: (dir: Point) => void;
  className?: string;
}

function getFoodStyle(type: FoodItem['type']) {
  switch (type) {
    case 'golden':
      return { color: '#f59e0b', glow: '#fbbf24', core: '#fef3c7' };
    case 'frost':
      return { color: '#06b6d4', glow: '#22d3ee', core: '#cffafe' };
    case 'shrink':
      return { color: '#a855f7', glow: '#c084fc', core: '#f3e8ff' };
    default:
      return { color: '#ec4899', glow: '#f472b6', core: '#fce7f3' };
  }
}

function drawFood(ctx: CanvasRenderingContext2D, item: FoodItem, now: number) {
  const pulse = 0.5 + 0.5 * Math.sin(now * 0.008);
  const cx = item.x * CELL_SIZE + CELL_SIZE / 2;
  const cy = item.y * CELL_SIZE + CELL_SIZE / 2;
  const { color, glow, core } = getFoodStyle(item.type);

  ctx.save();
  ctx.shadowColor = glow;
  ctx.shadowBlur = 10 + pulse * 8;

  // TTL countdown ring for expiring bonus foods
  if (item.ttl && item.ttl > 0) {
    const remaining = Math.max(0, 1 - (now - item.spawnedAt) / item.ttl);
    ctx.strokeStyle = glow;
    ctx.globalAlpha = 0.7;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(cx, cy, 10, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * remaining);
    ctx.stroke();
    ctx.globalAlpha = 1;
  }

  ctx.fillStyle = color;
  if (item.type === 'golden') {
    // Diamond
    const r = 6.8 + pulse * 1.2;
    ctx.beginPath();
    ctx.moveTo(cx, cy - r);
    ctx.lineTo(cx + r, cy);
    ctx.lineTo(cx, cy + r);
    ctx.lineTo(cx - r, cy);
    ctx.closePath();
    ctx.fill();
  } else if (item.type === 'frost') {
    // Rounded crystal square
    const s = 11.5 + pulse * 1.5;
    ctx.beginPath();
    ctx.roundRect(cx - s / 2, cy - s / 2, s, s, 3);
    ctx.fill();
  } else if (item.type === 'shrink') {
    // Hollow ring orb
    ctx.strokeStyle = color;
    ctx.lineWidth = 3.2;
    ctx.beginPath();
    ctx.arc(cx, cy, 6 + pulse * 1.1, 0, Math.PI * 2);
    ctx.stroke();
  } else {
    // Standard orb
    ctx.beginPath();
    ctx.arc(cx, cy, 6.8 + pulse * 1.4, 0, Math.PI * 2);
    ctx.fill();
  }

  ctx.shadowBlur = 0;
  ctx.fillStyle = core;
  ctx.beginPath();
  ctx.arc(cx - 1.4, cy - 1.4, item.type === 'shrink' ? 1.5 : 2.1, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

export function drawGameBoard(ctx: CanvasRenderingContext2D, state: RenderState, now: number) {
  ctx.clearRect(0, 0, BOARD_PX, BOARD_PX);

  // Subtle ambient arena background tint
  const grad = ctx.createRadialGradient(
    BOARD_PX / 2,
    BOARD_PX / 2,
    20,
    BOARD_PX / 2,
    BOARD_PX / 2,
    BOARD_PX * 0.72,
  );
  if (state.frostActive) {
    grad.addColorStop(0, 'rgba(6, 182, 212, 0.12)');
    grad.addColorStop(1, 'rgba(9, 9, 11, 0.65)');
  } else {
    grad.addColorStop(0, 'rgba(16, 185, 129, 0.05)');
    grad.addColorStop(1, 'rgba(9, 9, 11, 0.55)');
  }
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, BOARD_PX, BOARD_PX);

  // Borderless subtle dashed edge cue vs walled frame
  ctx.save();
  if (state.wrapAround) {
    ctx.strokeStyle = 'rgba(34, 211, 238, 0.35)';
    ctx.lineWidth = 2;
    ctx.setLineDash([6, 6]);
    ctx.strokeRect(1, 1, BOARD_PX - 2, BOARD_PX - 2);
  } else {
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.12)';
    ctx.lineWidth = 2;
    ctx.strokeRect(1, 1, BOARD_PX - 2, BOARD_PX - 2);
  }
  ctx.restore();

  // Optional grid dots
  if (state.showGrid) {
    ctx.fillStyle = 'rgba(255, 255, 255, 0.08)';
    for (let y = 0; y < GRID_SIZE; y++) {
      for (let x = 0; x < GRID_SIZE; x++) {
        ctx.fillRect(
          x * CELL_SIZE + CELL_SIZE / 2 - 0.75,
          y * CELL_SIZE + CELL_SIZE / 2 - 0.75,
          1.5,
          1.5,
        );
      }
    }
  }

  // Static maze walls
  if (state.walls.length > 0) {
    ctx.save();
    for (const w of state.walls) {
      const wx = w.x * CELL_SIZE + 1;
      const wy = w.y * CELL_SIZE + 1;
      const ws = CELL_SIZE - 2;
      ctx.fillStyle = '#27272a';
      ctx.beginPath();
      ctx.roundRect(wx, wy, ws, ws, 4);
      ctx.fill();
      ctx.strokeStyle = 'rgba(168, 85, 247, 0.45)';
      ctx.lineWidth = 1;
      ctx.stroke();
      // Subtle bevel highlight
      ctx.fillStyle = 'rgba(255, 255, 255, 0.06)';
      ctx.fillRect(wx + 2, wy + 2, ws - 4, 3);
    }
    ctx.restore();
  }

  // Moving patrol obstacles
  if (state.obstacles.length > 0) {
    ctx.save();
    ctx.shadowColor = '#f43f5e';
    ctx.shadowBlur = 10;
    for (const obs of state.obstacles) {
      const cells = obs.cells ?? [];
      for (const c of cells) {
        const ox = c.x * CELL_SIZE + 1.5;
        const oy = c.y * CELL_SIZE + 1.5;
        const os = CELL_SIZE - 3;
        ctx.fillStyle = '#9f1239';
        ctx.beginPath();
        ctx.roundRect(ox, oy, os, os, 4);
        ctx.fill();
        ctx.strokeStyle = '#fb7185';
        ctx.lineWidth = 1.4;
        ctx.stroke();
        // Diagonal warning stripe
        ctx.beginPath();
        ctx.moveTo(ox + 4, oy + os - 4);
        ctx.lineTo(ox + os - 4, oy + 4);
        ctx.strokeStyle = 'rgba(255, 228, 230, 0.5)';
        ctx.lineWidth = 1.2;
        ctx.stroke();
      }
    }
    ctx.restore();
  }

  // Exit portal beacon for campaign stages
  if (state.portal) {
    const px = state.portal.x * CELL_SIZE + CELL_SIZE / 2;
    const py = state.portal.y * CELL_SIZE + CELL_SIZE / 2;
    const spin = now * 0.004;
    ctx.save();
    if (state.portalUnlocked) {
      ctx.shadowColor = '#a3e635';
      ctx.shadowBlur = 16;
      ctx.strokeStyle = '#a3e635';
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.arc(px, py, 9, spin, spin + Math.PI * 1.4);
      ctx.stroke();
      ctx.fillStyle = 'rgba(163, 230, 53, 0.28)';
      ctx.beginPath();
      ctx.arc(px, py, 7, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#ecfccb';
      ctx.beginPath();
      ctx.arc(px, py, 2.8, 0, Math.PI * 2);
      ctx.fill();
    } else {
      ctx.strokeStyle = 'rgba(255, 255, 255, 0.25)';
      ctx.lineWidth = 2;
      ctx.setLineDash([3, 3]);
      ctx.beginPath();
      ctx.arc(px, py, 8, 0, Math.PI * 2);
      ctx.stroke();
    }
    ctx.restore();
  }

  // Ripples
  for (const r of state.ripples) {
    const age = now - r.born;
    if (age < 420) {
      const t = age / 420;
      ctx.save();
      ctx.strokeStyle = r.color;
      ctx.globalAlpha = 1 - t;
      ctx.lineWidth = 2 * (1 - t);
      ctx.beginPath();
      ctx.arc(
        r.x * CELL_SIZE + CELL_SIZE / 2,
        r.y * CELL_SIZE + CELL_SIZE / 2,
        6 + t * 22,
        0,
        Math.PI * 2,
      );
      ctx.stroke();
      ctx.restore();
    }
  }

  // Foods
  if (state.food) drawFood(ctx, state.food, now);
  if (state.bonusFood) drawFood(ctx, state.bonusFood, now);

  // Snake (smooth interpolated positions, skipping lerp when wrapping across edges)
  const { snake, prevSnake, interp, direction, frostActive } = state;
  const clampedInterp = Math.max(0, Math.min(1, interp));

  for (let i = snake.length - 1; i >= 0; i--) {
    const cur = snake[i];
    const prev = prevSnake[i] ?? prevSnake[prevSnake.length - 1] ?? cur;
    const dx = cur.x - prev.x;
    const dy = cur.y - prev.y;
    const isWrapJump = Math.abs(dx) > 1.5 || Math.abs(dy) > 1.5;

    const ix = isWrapJump ? cur.x : prev.x + dx * clampedInterp;
    const iy = isWrapJump ? cur.y : prev.y + dy * clampedInterp;

    const isHead = i === 0;
    const pad = isHead ? 1.5 : 2.2 + Math.min(1.5, i * 0.04);
    const size = CELL_SIZE - pad * 2;
    const sx = ix * CELL_SIZE + pad;
    const sy = iy * CELL_SIZE + pad;

    ctx.save();
    const fade = Math.max(0.45, 1 - i / Math.max(snake.length * 1.4, 14));
    if (frostActive) {
      ctx.shadowColor = '#22d3ee';
      ctx.shadowBlur = isHead ? 14 : 6;
      ctx.fillStyle = isHead ? '#06b6d4' : `rgba(34, 211, 238, ${fade})`;
    } else {
      ctx.shadowColor = '#4ade80';
      ctx.shadowBlur = isHead ? 14 : 6;
      ctx.fillStyle = isHead ? '#10b981' : `rgba(74, 222, 128, ${fade})`;
    }

    ctx.beginPath();
    ctx.roundRect(sx, sy, size, size, isHead ? 6 : 4.5);
    ctx.fill();

    if (isHead) {
      ctx.strokeStyle = frostActive ? '#a5f3fc' : '#6ee7b7';
      ctx.lineWidth = 1.4;
      ctx.stroke();

      // Directional glowing eyes
      const cx = sx + size / 2;
      const cy = sy + size / 2;
      const ex = direction.x * 3.8;
      const ey = direction.y * 3.8;
      const px = -direction.y * 3.4;
      const py = direction.x * 3.4;
      ctx.shadowBlur = 0;
      ctx.fillStyle = '#f8fafc';
      ctx.beginPath();
      ctx.arc(cx + ex + px, cy + ey + py, 1.7, 0, Math.PI * 2);
      ctx.arc(cx + ex - px, cy + ey - py, 1.7, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }

  // Particles
  if (state.particles.length > 0) {
    ctx.save();
    for (const p of state.particles) {
      const alpha = Math.max(0, p.life / p.maxLife);
      ctx.globalAlpha = alpha;
      ctx.fillStyle = p.color;
      ctx.beginPath();
      ctx.arc(p.x, p.y, p.size * alpha + 0.5, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }

  // Floating score popups
  if (state.floatingTexts.length > 0) {
    ctx.save();
    ctx.font = '700 12px "JetBrains Mono", ui-monospace, monospace';
    ctx.textAlign = 'center';
    for (const ft of state.floatingTexts) {
      const t = (now - ft.born) / ft.ttl;
      if (t >= 1) continue;
      ctx.globalAlpha = 1 - t;
      ctx.fillStyle = ft.color;
      ctx.fillText(
        ft.text,
        ft.x * CELL_SIZE + CELL_SIZE / 2,
        ft.y * CELL_SIZE + CELL_SIZE / 2 - t * 24,
      );
    }
    ctx.restore();
  }
}

function SnakeCanvas({ renderStateRef, onSwipe, className = '' }: SnakeCanvasProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const touchStartRef = useRef<Point | null>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    canvas.width = BOARD_PX * dpr;
    canvas.height = BOARD_PX * dpr;
    const ctx = canvas.getContext('2d');
    if (ctx) {
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    }

    let rafId = 0;
    const render = (now: number) => {
      if (ctx) {
        drawGameBoard(ctx, renderStateRef.current, now);
      }
      rafId = requestAnimationFrame(render);
    };
    rafId = requestAnimationFrame(render);
    return () => cancelAnimationFrame(rafId);
  }, [renderStateRef]);

  const handleTouchStart = (e: React.TouchEvent<HTMLCanvasElement>) => {
    if (!onSwipe || e.touches.length === 0) return;
    touchStartRef.current = { x: e.touches[0].clientX, y: e.touches[0].clientY };
  };

  const handleTouchEnd = (e: React.TouchEvent<HTMLCanvasElement>) => {
    if (!onSwipe || !touchStartRef.current || e.changedTouches.length === 0) return;
    const end = e.changedTouches[0];
    const dx = end.clientX - touchStartRef.current.x;
    const dy = end.clientY - touchStartRef.current.y;
    touchStartRef.current = null;
    if (Math.hypot(dx, dy) < 22) return;
    if (Math.abs(dx) > Math.abs(dy)) {
      onSwipe(dx > 0 ? { x: 1, y: 0 } : { x: -1, y: 0 });
    } else {
      onSwipe(dy > 0 ? { x: 0, y: 1 } : { x: 0, y: -1 });
    }
  };

  return (
    <canvas
      ref={canvasRef}
      onTouchStart={handleTouchStart}
      onTouchEnd={handleTouchEnd}
      className={`block w-full h-full touch-none ${className}`}
      aria-label="Snake game board"
    />
  );
}

export default memo(SnakeCanvas);

/** Subtle ambient animated snake gliding behind the Main Menu */
export const MenuBackdropCanvas = memo(function MenuBackdropCanvas() {
  const ref = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    const canvas = ref.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    const w = 680;
    const h = 480;
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    canvas.width = w * dpr;
    canvas.height = h * dpr;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

    let rafId = 0;
    const draw = (now: number) => {
      ctx.clearRect(0, 0, w, h);

      // Subtle dotted backdrop
      ctx.fillStyle = 'rgba(255,255,255,0.045)';
      for (let y = 16; y < h; y += 28) {
        for (let x = 16; x < w; x += 28) {
          ctx.fillRect(x, y, 1.5, 1.5);
        }
      }

      // Smooth figure-eight ambient neon snake trail
      const t = now * 0.00075;
      const segs = 22;
      for (let i = segs - 1; i >= 0; i--) {
        const s = t - i * 0.075;
        const x = w * 0.5 + Math.sin(s) * w * 0.36;
        const y = h * 0.5 + Math.sin(s * 2) * h * 0.28;
        const alpha = (1 - i / segs) * 0.34;
        const r = 9 - (i / segs) * 4;
        ctx.save();
        ctx.shadowColor = i === 0 ? '#4ade80' : '#10b981';
        ctx.shadowBlur = i === 0 ? 18 : 8;
        ctx.fillStyle = `rgba(52, 211, 153, ${alpha})`;
        ctx.beginPath();
        ctx.arc(x, y, r, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      }

      rafId = requestAnimationFrame(draw);
    };
    rafId = requestAnimationFrame(draw);
    return () => cancelAnimationFrame(rafId);
  }, []);

  return (
    <canvas
      ref={ref}
      aria-hidden="true"
      className="absolute inset-0 w-full h-full object-cover pointer-events-none opacity-80"
    />
  );
});
