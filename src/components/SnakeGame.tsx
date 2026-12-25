import { memo, useState, useEffect, useCallback, useRef } from 'react';
import { Volume2, VolumeX, Trophy } from 'lucide-react';

const GRID_SIZE = 20;
const CELL_SIZE = 20;
const BOARD_PX = GRID_SIZE * CELL_SIZE;
const INITIAL_SNAKE: Point[] = [
  { x: 10, y: 10 },
  { x: 10, y: 11 },
  { x: 10, y: 12 },
];
const INITIAL_DIRECTION: Point = { x: 0, y: -1 };
const INITIAL_FOOD: Point = { x: 15, y: 5 };
const BASE_STEP_MS = 145;
const MIN_STEP_MS = 55;
const HIGH_SCORE_KEY = 'synth_snake_high_score';

type Point = { x: number; y: number };
type GameStatus = 'idle' | 'playing' | 'paused' | 'gameover' | 'won';
type Ripple = { x: number; y: number; born: number };

const generateFood = (snake: Point[]): Point | null => {
  const occupied = new Set(snake.map((s) => s.y * GRID_SIZE + s.x));
  const empty: number[] = [];
  const total = GRID_SIZE * GRID_SIZE;
  for (let i = 0; i < total; i++) {
    if (!occupied.has(i)) empty.push(i);
  }
  if (empty.length === 0) return null;
  const pick = empty[Math.floor(Math.random() * empty.length)];
  return { x: pick % GRID_SIZE, y: Math.floor(pick / GRID_SIZE) };
};

// Shared Web Audio API helper for crisp retro SFX
let audioCtx: AudioContext | null = null;

function ensureAudioCtx(): AudioContext | null {
  try {
    if (!audioCtx) {
      const AudioContextCtor =
        window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (!AudioContextCtor) return null;
      audioCtx = new AudioContextCtor();
    }
    if (audioCtx.state === 'suspended') {
      audioCtx.resume().catch(() => {});
    }
    return audioCtx;
  } catch {
    return null;
  }
}

function playEatBeep() {
  const ctx = ensureAudioCtx();
  if (!ctx) return;
  try {
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.type = 'square';
    osc.frequency.setValueAtTime(580, now);
    osc.frequency.exponentialRampToValueAtTime(1180, now + 0.085);
    gain.gain.setValueAtTime(0.18, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.11);
    osc.start(now);
    osc.stop(now + 0.11);
  } catch {
    // Ignore audio errors
  }
}

function playGameOverTone() {
  const ctx = ensureAudioCtx();
  if (!ctx) return;
  try {
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(260, now);
    osc.frequency.exponentialRampToValueAtTime(95, now + 0.28);
    gain.gain.setValueAtTime(0.14, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.3);
    osc.start(now);
    osc.stop(now + 0.3);
  } catch {
    // Ignore audio errors
  }
}

function getSpeedMs(score: number): number {
  return Math.max(MIN_STEP_MS, BASE_STEP_MS - Math.floor(score / 50) * 10);
}

function loadHighScore(): number {
  try {
    const raw = localStorage.getItem(HIGH_SCORE_KEY);
    const parsed = raw ? parseInt(raw, 10) : 0;
    return Number.isFinite(parsed) && parsed > 0 ? parsed : 0;
  } catch {
    return 0;
  }
}

function SnakeGame() {
  const [status, setStatus] = useState<GameStatus>('idle');
  const [score, setScore] = useState(0);
  const [highScore, setHighScore] = useState<number>(loadHighScore);
  const [sfxEnabled, setSfxEnabled] = useState(true);

  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const snakeRef = useRef<Point[]>(INITIAL_SNAKE.map((p) => ({ ...p })));
  const directionRef = useRef<Point>({ ...INITIAL_DIRECTION });
  const inputQueueRef = useRef<Point[]>([]);
  const foodRef = useRef<Point>({ ...INITIAL_FOOD });
  const scoreRef = useRef(0);
  const highScoreRef = useRef(highScore);
  const statusRef = useRef<GameStatus>('idle');
  const sfxEnabledRef = useRef(true);
  const ripplesRef = useRef<Ripple[]>([]);
  const lastFrameRef = useRef(0);
  const accumulatorRef = useRef(0);

  statusRef.current = status;
  sfxEnabledRef.current = sfxEnabled;
  highScoreRef.current = highScore;

  const commitScore = useCallback((nextScore: number) => {
    scoreRef.current = nextScore;
    setScore(nextScore);
    if (nextScore > highScoreRef.current) {
      highScoreRef.current = nextScore;
      setHighScore(nextScore);
      try {
        localStorage.setItem(HIGH_SCORE_KEY, String(nextScore));
      } catch {
        // Ignore storage errors
      }
    }
  }, []);

  const resetGame = useCallback(() => {
    snakeRef.current = INITIAL_SNAKE.map((p) => ({ ...p }));
    directionRef.current = { ...INITIAL_DIRECTION };
    inputQueueRef.current = [];
    foodRef.current = { ...INITIAL_FOOD };
    ripplesRef.current = [];
    accumulatorRef.current = 0;
    scoreRef.current = 0;
    setScore(0);
    setStatus('idle');
  }, []);

  const startGame = useCallback(() => {
    if (sfxEnabledRef.current) {
      ensureAudioCtx();
    }
    if (statusRef.current === 'idle') {
      accumulatorRef.current = 0;
      setStatus('playing');
    } else if (statusRef.current === 'gameover' || statusRef.current === 'won') {
      resetGame();
      accumulatorRef.current = 0;
      setStatus('playing');
    }
  }, [resetGame]);

  // Step simulation once (pure refs, never called inside React state updaters)
  const stepSimulation = useCallback(() => {
    const queue = inputQueueRef.current;
    while (queue.length > 0) {
      const candidate = queue.shift()!;
      const cur = directionRef.current;
      // Disallow direct 180-degree reversal
      if (candidate.x !== -cur.x || candidate.y !== -cur.y) {
        directionRef.current = candidate;
        break;
      }
    }

    const snake = snakeRef.current;
    const head = snake[0];
    const dir = directionRef.current;
    const newHead: Point = { x: head.x + dir.x, y: head.y + dir.y };

    // Wall collision
    if (
      newHead.x < 0 ||
      newHead.x >= GRID_SIZE ||
      newHead.y < 0 ||
      newHead.y >= GRID_SIZE
    ) {
      if (sfxEnabledRef.current) playGameOverTone();
      setStatus('gameover');
      return;
    }

    const food = foodRef.current;
    const willEat = newHead.x === food.x && newHead.y === food.y;

    // Self collision (tail vacates if not eating)
    const bodyLimit = willEat ? snake.length : snake.length - 1;
    for (let i = 0; i < bodyLimit; i++) {
      if (snake[i].x === newHead.x && snake[i].y === newHead.y) {
        if (sfxEnabledRef.current) playGameOverTone();
        setStatus('gameover');
        return;
      }
    }

    const nextSnake = [newHead, ...snake];
    if (willEat) {
      if (sfxEnabledRef.current) playEatBeep();
      ripplesRef.current.push({ x: food.x, y: food.y, born: performance.now() });
      const nextScore = scoreRef.current + 10;
      commitScore(nextScore);

      const nextFood = generateFood(nextSnake);
      if (!nextFood) {
        snakeRef.current = nextSnake;
        setStatus('won');
        return;
      }
      foodRef.current = nextFood;
    } else {
      nextSnake.pop();
    }

    snakeRef.current = nextSnake;
  }, [commitScore]);

  // Draw crisp HiDPI canvas frame
  const drawBoard = useCallback((now: number) => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    ctx.clearRect(0, 0, BOARD_PX, BOARD_PX);

    // Subtle dot grid
    ctx.fillStyle = 'rgba(255, 255, 255, 0.1)';
    for (let y = 0; y < GRID_SIZE; y++) {
      for (let x = 0; x < GRID_SIZE; x++) {
        ctx.fillRect(x * CELL_SIZE + CELL_SIZE / 2 - 0.75, y * CELL_SIZE + CELL_SIZE / 2 - 0.75, 1.5, 1.5);
      }
    }

    // Eat ripple rings
    const ripples = ripplesRef.current;
    if (ripples.length > 0) {
      const alive: Ripple[] = [];
      for (const r of ripples) {
        const age = now - r.born;
        if (age < 420) {
          const t = age / 420;
          ctx.save();
          ctx.strokeStyle = `rgba(244, 114, 182, ${1 - t})`;
          ctx.lineWidth = 2 * (1 - t);
          ctx.beginPath();
          ctx.arc(
            r.x * CELL_SIZE + CELL_SIZE / 2,
            r.y * CELL_SIZE + CELL_SIZE / 2,
            6 + t * 20,
            0,
            Math.PI * 2,
          );
          ctx.stroke();
          ctx.restore();
          alive.push(r);
        }
      }
      ripplesRef.current = alive;
    }

    // Pulsing pink food node
    const food = foodRef.current;
    const pulse = 0.5 + 0.5 * Math.sin(now * 0.008);
    const fx = food.x * CELL_SIZE + CELL_SIZE / 2;
    const fy = food.y * CELL_SIZE + CELL_SIZE / 2;
    ctx.save();
    ctx.shadowColor = '#f472b6';
    ctx.shadowBlur = 10 + pulse * 8;
    ctx.fillStyle = '#ec4899';
    ctx.beginPath();
    ctx.arc(fx, fy, 6.5 + pulse * 1.4, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#fbcfe8';
    ctx.beginPath();
    ctx.arc(fx - 1.5, fy - 1.5, 2, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();

    // Snake body & head
    const snake = snakeRef.current;
    for (let i = snake.length - 1; i >= 0; i--) {
      const seg = snake[i];
      const isHead = i === 0;
      const sx = seg.x * CELL_SIZE + 1.5;
      const sy = seg.y * CELL_SIZE + 1.5;
      const size = CELL_SIZE - 3;

      ctx.save();
      ctx.shadowColor = '#4ade80';
      ctx.shadowBlur = isHead ? 12 : 6;
      const fade = Math.max(0.42, 1 - i / Math.max(snake.length * 1.6, 12));
      ctx.fillStyle = isHead ? '#10b981' : `rgba(74, 222, 128, ${fade})`;

      ctx.beginPath();
      ctx.roundRect(sx, sy, size, size, isHead ? 5 : 4);
      ctx.fill();

      if (isHead) {
        ctx.strokeStyle = '#6ee7b7';
        ctx.lineWidth = 1.5;
        ctx.stroke();

        // Tiny glowing directional eyes
        const dir = directionRef.current;
        const cx = sx + size / 2;
        const cy = sy + size / 2;
        const ex = dir.x * 3.5;
        const ey = dir.y * 3.5;
        const px = -dir.y * 3.2;
        const py = dir.x * 3.2;
        ctx.shadowBlur = 0;
        ctx.fillStyle = '#ecfdf5';
        ctx.beginPath();
        ctx.arc(cx + ex + px, cy + ey + py, 1.5, 0, Math.PI * 2);
        ctx.arc(cx + ex - px, cy + ey - py, 1.5, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();
    }
  }, []);

  // Configure HiDPI canvas once
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const dpr = window.devicePixelRatio || 1;
    canvas.width = BOARD_PX * dpr;
    canvas.height = BOARD_PX * dpr;
    const ctx = canvas.getContext('2d');
    if (ctx) {
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    }
    drawBoard(performance.now());
  }, [drawBoard]);

  // Smooth rAF game loop with fixed timestep
  useEffect(() => {
    let rafId = 0;
    lastFrameRef.current = performance.now();

    const frame = (now: number) => {
      const dt = Math.min(100, now - lastFrameRef.current);
      lastFrameRef.current = now;

      if (statusRef.current === 'playing') {
        accumulatorRef.current += dt;
        const stepMs = getSpeedMs(scoreRef.current);
        while (accumulatorRef.current >= stepMs && statusRef.current === 'playing') {
          accumulatorRef.current -= stepMs;
          stepSimulation();
        }
      }

      drawBoard(now);
      rafId = requestAnimationFrame(frame);
    };

    rafId = requestAnimationFrame(frame);
    return () => cancelAnimationFrame(rafId);
  }, [stepSimulation, drawBoard]);

  // Single persistent keyboard handler (never torn down on state flips)
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      if (target && (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA')) return;

      const key = e.key.toLowerCase();
      let dir: Point | null = null;

      if (key === 'arrowup' || key === 'w') dir = { x: 0, y: -1 };
      else if (key === 'arrowdown' || key === 's') dir = { x: 0, y: 1 };
      else if (key === 'arrowleft' || key === 'a') dir = { x: -1, y: 0 };
      else if (key === 'arrowright' || key === 'd') dir = { x: 1, y: 0 };

      if (dir) {
        e.preventDefault();
        if (sfxEnabledRef.current) {
          ensureAudioCtx();
        }

        if (statusRef.current === 'idle') {
          inputQueueRef.current = [dir];
          accumulatorRef.current = 0;
          setStatus('playing');
          return;
        }

        if (statusRef.current === 'playing') {
          const queue = inputQueueRef.current;
          const lastDir = queue.length > 0 ? queue[queue.length - 1] : directionRef.current;
          if (queue.length < 2 && (dir.x !== lastDir.x || dir.y !== lastDir.y)) {
            if (dir.x !== -lastDir.x || dir.y !== -lastDir.y) {
              queue.push(dir);
            }
          }
        }
        return;
      }

      if (e.key === ' ') {
        e.preventDefault();
        if (statusRef.current === 'playing') {
          setStatus('paused');
        } else if (statusRef.current === 'paused') {
          accumulatorRef.current = 0;
          setStatus('playing');
        } else if (statusRef.current === 'gameover' || statusRef.current === 'won') {
          resetGame();
          setStatus('playing');
        }
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [resetGame]);

  const speedLevel = Math.floor(score / 50) + 1;

  return (
    <div className="flex gap-5 items-center z-10 font-sans p-2 select-none">
      {/* Left Area (Score, High Score, Controls Tip) */}
      <div className="flex flex-col gap-3.5 w-40 shrink-0 self-stretch justify-between py-1">
        <div className="bg-black/30 border border-white/5 px-4 py-4 rounded-2xl flex flex-col items-center gap-3 w-full shadow-inner">
          <div className="text-center">
            <p className="text-[10px] text-white/40 uppercase tracking-widest font-bold">Score</p>
            <p className="text-3xl font-mono text-emerald-400 font-bold tracking-tight tabular-nums">
              {score.toString().padStart(4, '0')}
            </p>
          </div>
          <div className="w-full h-[1px] bg-white/10" />
          <div className="flex items-center gap-1.5 text-purple-300/90 font-mono text-xs tabular-nums">
            <Trophy className="w-3.5 h-3.5 text-purple-400" />
            <span>{highScore.toString().padStart(4, '0')}</span>
          </div>
        </div>

        <div className="bg-pink-500/10 border border-pink-500/20 p-3.5 rounded-2xl w-full">
          <p className="text-[10px] text-pink-400 font-bold uppercase tracking-widest mb-1.5 flex items-center justify-between">
            <span className="flex items-center gap-1.5">
              <span className="w-2 h-2 rounded-full bg-pink-500 animate-pulse" />
              Speed
            </span>
            <span className="font-mono text-pink-200">LV.{speedLevel}</span>
          </p>
          <p className="text-[10px] leading-relaxed text-pink-100/70">
            Eat pink nodes to grow and boost tempo!
          </p>
        </div>

        <div className="flex flex-col items-center gap-2">
          <button
            type="button"
            onClick={() => {
              setSfxEnabled((prev) => {
                if (!prev) ensureAudioCtx();
                return !prev;
              });
            }}
            className={`w-full flex items-center justify-center gap-2 py-1.5 px-3 rounded-xl text-[10px] font-mono uppercase tracking-wider border transition-colors cursor-pointer ${
              sfxEnabled
                ? 'bg-white/5 border-white/10 text-emerald-300 hover:bg-white/10'
                : 'bg-pink-500/10 border-pink-500/20 text-pink-300 hover:bg-pink-500/20'
            }`}
          >
            {sfxEnabled ? <Volume2 className="w-3.5 h-3.5" /> : <VolumeX className="w-3.5 h-3.5" />}
            SFX {sfxEnabled ? 'ON' : 'OFF'}
          </button>

          <p className="text-white/35 font-sans text-[10px] text-center leading-relaxed">
            <span className="font-mono text-white/60 bg-white/5 py-0.5 px-1 rounded">WASD</span> / Arrows
            <br />
            Space to pause
          </p>
        </div>
      </div>

      {/* Game Board (HiDPI Canvas) */}
      <div className="glass p-3 rounded-[2rem] relative shrink-0">
        <div
          className="relative bg-black/40 rounded-xl overflow-hidden"
          style={{ width: `${BOARD_PX}px`, height: `${BOARD_PX}px` }}
        >
          <canvas
            ref={canvasRef}
            className="block w-full h-full"
            aria-label="Snake game board"
          />

          {/* Overlays */}
          {status === 'idle' && (
            <button
              type="button"
              onClick={startGame}
              className="absolute inset-0 flex flex-col items-center justify-center bg-zinc-950/65 backdrop-blur-xs z-20 text-center px-4 cursor-pointer"
            >
              <span className="text-emerald-400 font-mono text-base font-bold drop-shadow-[0_0_8px_rgba(52,211,153,0.8)] mb-1">
                PRESS ANY KEY
              </span>
              <span className="text-white/40 font-mono text-[10px] uppercase tracking-widest">
                or click to start
              </span>
            </button>
          )}

          {status === 'paused' && (
            <button
              type="button"
              onClick={() => {
                accumulatorRef.current = 0;
                setStatus('playing');
              }}
              className="absolute inset-0 flex flex-col items-center justify-center bg-zinc-950/50 backdrop-blur-xs z-20 cursor-pointer"
            >
              <span className="text-white font-mono text-2xl tracking-widest font-bold drop-shadow-[0_0_6px_rgba(255,255,255,0.5)]">
                PAUSED
              </span>
              <span className="text-white/40 font-mono text-[10px] uppercase tracking-widest mt-1">
                Space or click to resume
              </span>
            </button>
          )}

          {(status === 'gameover' || status === 'won') && (
            <div className="absolute inset-0 flex flex-col items-center justify-center bg-zinc-950/80 backdrop-blur-[2px] z-20 space-y-3">
              <h2
                className={`font-mono text-2xl font-bold tracking-widest ${
                  status === 'won'
                    ? 'text-emerald-400 drop-shadow-[0_0_10px_rgba(52,211,153,0.8)]'
                    : 'text-pink-500 drop-shadow-[0_0_10px_rgba(236,72,153,0.8)]'
                }`}
              >
                {status === 'won' ? 'YOU WIN!' : 'GAME OVER'}
              </h2>
              <p className="text-white/80 font-mono text-sm tabular-nums">
                Score: {score} &bull; Best: {highScore}
              </p>
              <button
                type="button"
                onClick={startGame}
                className="mt-1 px-5 py-2 bg-white text-black text-xs font-bold font-mono uppercase tracking-wider hover:scale-105 active:scale-95 transition-transform rounded-full shadow-[0_0_15px_rgba(255,255,255,0.2)] cursor-pointer"
              >
                Play Again
              </button>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

export default memo(SnakeGame);
