import { memo, useState, useEffect, useCallback, useRef } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import {
  Play,
  Pause,
  RotateCcw,
  Home,
  Volume2,
  VolumeX,
  Music,
  ChevronUp,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  Star,
  Trophy,
  ArrowRight,
  Award,
  Layers,
} from 'lucide-react';
import {
  BOARD_PX,
  CELL_SIZE,
  Difficulty,
  FoodItem,
  FoodType,
  GameMode,
  GameSettings,
  GRID_SIZE,
  INITIAL_DIRECTION,
  INITIAL_SNAKE,
  MenuScreen,
  MovingObstacle,
  PlayStatus,
  Point,
  ProgressData,
} from '../game/types';
import {
  BADGES,
  CAMPAIGN_STAGES,
  DIFFICULTIES,
  GAME_MODES,
  MAZE_LEVELS,
} from '../game/levels';
import {
  loadProgress,
  recordRunScore,
  resetAllProgress,
  saveProgress,
  unlockMazeCompletion,
  unlockStageCompletion,
} from '../game/storage';
import {
  playBonusSfx,
  playCountdownSfx,
  playEatSfx,
  playFrostSfx,
  playGameOverSfx,
  playPauseSfx,
  playPortalUnlockSfx,
  playShrinkSfx,
  playUiClickSfx,
  playVictorySfx,
  startBackgroundMusic,
  stopBackgroundMusic,
  unlockAudio,
} from '../game/audio';
import SnakeCanvas, { RenderState } from './SnakeCanvas';
import {
  DifficultySelectScreen,
  HighScoresScreen,
  HowToPlayScreen,
  LevelsScreen,
  MainMenu,
  ModeSelectScreen,
  SettingsScreen,
} from './SnakeMenus';

interface SnakeGameProps {
  onExit?: () => void;
}

function buildObstacleCells(obs: MovingObstacle): Point[] {
  const cells: Point[] = [];
  const dx = obs.end.x - obs.start.x;
  const dy = obs.end.y - obs.start.y;
  const steps = Math.max(Math.abs(dx), Math.abs(dy));
  const phase = Math.max(0, Math.min(steps, obs.phase ?? 0));
  const ratio = steps === 0 ? 0 : phase / steps;
  const anchorX = Math.round(obs.start.x + dx * ratio);
  const anchorY = Math.round(obs.start.y + dy * ratio);

  for (let i = 0; i < obs.length; i++) {
    cells.push({
      x: obs.orientation === 'h' ? anchorX + i : anchorX,
      y: obs.orientation === 'v' ? anchorY + i : anchorY,
    });
  }
  return cells;
}

function initMovingObstacles(
  defs: Omit<MovingObstacle, 'cells' | 'phase' | 'dir'>[],
  speedMult: number,
): MovingObstacle[] {
  return defs.map((def, idx) => {
    const obs: MovingObstacle = {
      ...def,
      speedMs: Math.max(120, Math.round(def.speedMs * speedMult)),
      phase: idx % 2 === 0 ? 0 : Math.max(0, Math.max(Math.abs(def.end.x - def.start.x), Math.abs(def.end.y - def.start.y))),
      dir: idx % 2 === 0 ? 1 : -1,
    };
    obs.cells = buildObstacleCells(obs);
    return obs;
  });
}

function collectBlockedKeys(
  snake: Point[],
  walls: Point[],
  obstacles: MovingObstacle[],
  portal: Point | null,
  extra?: Point[],
): Set<number> {
  const set = new Set<number>();
  for (const s of snake) set.add(s.y * GRID_SIZE + s.x);
  for (const w of walls) set.add(w.y * GRID_SIZE + w.x);
  for (const o of obstacles) {
    for (const c of o.cells ?? []) {
      set.add(c.y * GRID_SIZE + c.x);
    }
  }
  if (portal) set.add(portal.y * GRID_SIZE + portal.x);
  if (extra) {
    for (const p of extra) set.add(p.y * GRID_SIZE + p.x);
  }
  return set;
}

function spawnFood(
  blocked: Set<number>,
  type: FoodType,
  now: number,
): FoodItem | null {
  const empty: number[] = [];
  const total = GRID_SIZE * GRID_SIZE;
  for (let i = 0; i < total; i++) {
    if (!blocked.has(i)) empty.push(i);
  }
  if (empty.length === 0) return null;
  const pick = empty[Math.floor(Math.random() * empty.length)];
  const points =
    type === 'golden' ? 30 : type === 'frost' ? 15 : type === 'shrink' ? 20 : 10;
  const ttl = type === 'standard' ? undefined : type === 'golden' ? 7500 : 9000;
  return {
    x: pick % GRID_SIZE,
    y: Math.floor(pick / GRID_SIZE),
    type,
    points,
    spawnedAt: now,
    ttl,
  };
}

function formatClock(sec: number): string {
  const clamped = Math.max(0, Math.ceil(sec));
  const m = Math.floor(clamped / 60);
  const s = clamped % 60;
  return `${m}:${s.toString().padStart(2, '0')}`;
}

function SnakeGame({ onExit }: SnakeGameProps) {
  const [progress, setProgress] = useState<ProgressData>(loadProgress);
  const [screen, setScreen] = useState<MenuScreen>('menu');
  const [levelsInitialTab, setLevelsInitialTab] = useState<'campaign' | 'maze'>('campaign');
  const [mode, setMode] = useState<GameMode>('classic');
  const [difficulty, setDifficulty] = useState<Difficulty>('medium');
  const [activeMazeId, setActiveMazeId] = useState(1);
  const [activeStageId, setActiveStageId] = useState(1);

  const [playStatus, setPlayStatus] = useState<PlayStatus>('countdown');
  const [countdownVal, setCountdownVal] = useState<number>(3);
  const [score, setScore] = useState(0);
  const [foodEaten, setFoodEaten] = useState(0);
  const [timeLeft, setTimeLeft] = useState<number | null>(null);
  const [speedLevel, setSpeedLevel] = useState(1);
  const [portalUnlocked, setPortalUnlocked] = useState(false);
  const [toast, setToast] = useState<string | null>(null);
  const [frostRemaining, setFrostRemaining] = useState(0);
  const [lastRunMeta, setLastRunMeta] = useState<{
    isNewBest: boolean;
    stars: number;
    newBadges: string[];
    reason: string;
    campaignAllCleared: boolean;
  }>({ isNewBest: false, stars: 0, newBadges: [], reason: '', campaignAllCleared: false });

  // Mirror refs for high-frequency rAF loop
  const playStatusRef = useRef<PlayStatus>('countdown');
  const screenRef = useRef<MenuScreen>('menu');
  const settingsRef = useRef<GameSettings>(progress.settings);
  const modeRef = useRef<GameMode>(mode);
  const diffRef = useRef<Difficulty>(difficulty);
  const mazeIdRef = useRef(activeMazeId);
  const stageIdRef = useRef(activeStageId);
  const progressRef = useRef(progress);

  const scoreRef = useRef(0);
  const foodEatenRef = useRef(0);
  const timeLeftRef = useRef<number | null>(null);
  const frostUntilRef = useRef(0);
  const portalUnlockedRef = useRef(false);
  const inputQueueRef = useRef<Point[]>([]);
  const accumulatorRef = useRef(0);
  const obstacleTimersRef = useRef<Record<string, number>>({});
  const lastFrameRef = useRef(0);
  const countdownTimerRef = useRef<number | null>(null);
  const toastTimerRef = useRef<number | null>(null);

  const renderStateRef = useRef<RenderState>({
    snake: INITIAL_SNAKE.map((p) => ({ ...p })),
    prevSnake: INITIAL_SNAKE.map((p) => ({ ...p })),
    direction: { ...INITIAL_DIRECTION },
    food: null,
    bonusFood: null,
    walls: [],
    obstacles: [],
    portal: null,
    portalUnlocked: false,
    wrapAround: false,
    showGrid: progress.settings.showGrid,
    frostActive: false,
    ripples: [],
    particles: [],
    floatingTexts: [],
    interp: 1,
  });

  playStatusRef.current = playStatus;
  screenRef.current = screen;
  settingsRef.current = progress.settings;
  modeRef.current = mode;
  diffRef.current = difficulty;
  mazeIdRef.current = activeMazeId;
  stageIdRef.current = activeStageId;
  progressRef.current = progress;

  // Keep showGrid synced live
  useEffect(() => {
    renderStateRef.current.showGrid = progress.settings.showGrid;
  }, [progress.settings.showGrid]);

  // Background synth music lifecycle
  useEffect(() => {
    if (progress.settings.musicEnabled) {
      startBackgroundMusic();
    } else {
      stopBackgroundMusic();
    }
    return () => {
      stopBackgroundMusic();
    };
  }, [progress.settings.musicEnabled]);

  const showToast = useCallback((msg: string, ms = 2200) => {
    setToast(msg);
    if (toastTimerRef.current !== null) window.clearTimeout(toastTimerRef.current);
    toastTimerRef.current = window.setTimeout(() => setToast(null), ms);
  }, []);

  const clearCountdown = useCallback(() => {
    if (countdownTimerRef.current !== null) {
      window.clearTimeout(countdownTimerRef.current);
      countdownTimerRef.current = null;
    }
  }, []);

  useEffect(() => {
    return () => {
      clearCountdown();
      if (toastTimerRef.current !== null) window.clearTimeout(toastTimerRef.current);
    };
  }, [clearCountdown]);

  const clickSfx = useCallback(() => {
    unlockAudio();
    if (settingsRef.current.sfxEnabled) playUiClickSfx();
  }, []);

  const updateSettings = useCallback((patch: Partial<GameSettings>) => {
    unlockAudio();
    setProgress((prev) => {
      const next: ProgressData = {
        ...prev,
        settings: { ...prev.settings, ...patch },
      };
      saveProgress(next);
      return next;
    });
  }, []);

  const emitBurst = useCallback((gx: number, gy: number, color: string, count = 10) => {
    const rs = renderStateRef.current;
    const cx = gx * CELL_SIZE + CELL_SIZE / 2;
    const cy = gy * CELL_SIZE + CELL_SIZE / 2;
    for (let i = 0; i < count; i++) {
      const angle = (Math.PI * 2 * i) / count + (Math.random() - 0.5) * 0.4;
      const spd = 40 + Math.random() * 75;
      rs.particles.push({
        x: cx,
        y: cy,
        vx: Math.cos(angle) * spd,
        vy: Math.sin(angle) * spd,
        life: 0.36 + Math.random() * 0.22,
        maxLife: 0.52,
        color,
        size: 2.2 + Math.random() * 1.8,
      });
    }
  }, []);

  const getStepMs = useCallback(() => {
    const cfg = DIFFICULTIES[diffRef.current];
    const m = modeRef.current;
    const ramp = m === 'speed' ? cfg.speedRampPerFood * 1.8 : cfg.speedRampPerFood;
    let ms = Math.max(cfg.minStepMs, cfg.baseStepMs - foodEatenRef.current * ramp);
    if (performance.now() < frostUntilRef.current) {
      ms *= 1.48;
    }
    return ms;
  }, []);

  const finishRun = useCallback(
    (outcome: 'gameover' | 'victory', reason: string) => {
      clearCountdown();
      playStatusRef.current = outcome;
      setPlayStatus(outcome);

      const m = modeRef.current;
      const finalScore = scoreRef.current;
      const eaten = foodEatenRef.current;
      const diff = diffRef.current;
      const label =
        m === 'maze'
          ? `Maze ${mazeIdRef.current}`
          : m === 'campaign'
            ? `Stage ${stageIdRef.current}`
            : undefined;

      const { next: afterScore, isNewBest, newBadges } = recordRunScore(
        progressRef.current,
        m,
        finalScore,
        eaten,
        diff,
        label,
      );

      let updated = afterScore;
      let earnedStars = 0;
      const allNewBadges = [...newBadges];
      let campaignAllCleared = false;

      if (outcome === 'victory') {
        if (settingsRef.current.sfxEnabled) playVictorySfx();
        if (m === 'maze') {
          updated = unlockMazeCompletion(updated, mazeIdRef.current, MAZE_LEVELS.length);
          earnedStars = diff === 'hard' ? 3 : diff === 'medium' ? 2 : 1;
        } else if (m === 'campaign') {
          const stage = CAMPAIGN_STAGES.find((s) => s.id === stageIdRef.current);
          const timeBonus =
            stage?.timeLimitSec && timeLeftRef.current !== null && timeLeftRef.current > stage.timeLimitSec * 0.35;
          earnedStars = Math.min(3, Math.max(1, DIFFICULTIES[diff].starBonus + (timeBonus ? 1 : 0)));
          const res = unlockStageCompletion(
            updated,
            stageIdRef.current,
            CAMPAIGN_STAGES.length,
            earnedStars,
            stage?.badgeId,
          );
          updated = res.next;
          if (res.newBadge) allNewBadges.push(res.newBadge);
          if (stageIdRef.current >= CAMPAIGN_STAGES.length) {
            campaignAllCleared = true;
          }
        } else if (m === 'time-attack') {
          earnedStars = finalScore >= 240 ? 3 : finalScore >= 140 ? 2 : 1;
        }
      } else {
        if (settingsRef.current.sfxEnabled) playGameOverSfx();
      }

      progressRef.current = updated;
      setProgress(updated);
      setLastRunMeta({
        isNewBest,
        stars: earnedStars,
        newBadges: allNewBadges,
        reason,
        campaignAllCleared,
      });
    },
    [clearCountdown],
  );

  // Launch a fresh run with 3-2-1-GO countdown
  const startRun = useCallback(
    (
      overrideMode?: GameMode,
      overrideMazeId?: number,
      overrideStageId?: number,
    ) => {
      unlockAudio();
      clearCountdown();

      const nextMode = overrideMode ?? modeRef.current;
      const nextMazeId = overrideMazeId ?? mazeIdRef.current;
      const nextStageId = overrideStageId ?? stageIdRef.current;
      const cfg = DIFFICULTIES[diffRef.current];

      setMode(nextMode);
      setActiveMazeId(nextMazeId);
      setActiveStageId(nextStageId);
      modeRef.current = nextMode;
      mazeIdRef.current = nextMazeId;
      stageIdRef.current = nextStageId;

      const mazeDef = MAZE_LEVELS.find((m) => m.id === nextMazeId) ?? MAZE_LEVELS[0];
      const stageDef = CAMPAIGN_STAGES.find((s) => s.id === nextStageId) ?? CAMPAIGN_STAGES[0];

      const walls =
        nextMode === 'maze'
          ? mazeDef.walls
          : nextMode === 'campaign'
            ? stageDef.walls
            : [];
      const obsDefs =
        nextMode === 'maze'
          ? mazeDef.movingObstacles
          : nextMode === 'campaign'
            ? stageDef.movingObstacles
            : [];
      const obstacles = initMovingObstacles(obsDefs, cfg.obstacleSpeedMultiplier);
      const portal = nextMode === 'campaign' && stageDef.portal ? { ...stageDef.portal } : null;
      const wrapAround =
        nextMode === 'borderless' ||
        nextMode === 'time-attack' ||
        (nextMode === 'maze' && Boolean(mazeDef.wrapAround)) ||
        (nextMode === 'campaign' && Boolean(stageDef.wrapAround));

      const initialTimer =
        nextMode === 'time-attack'
          ? Math.round(settingsRef.current.timeAttackDuration)
          : nextMode === 'campaign' && stageDef.timeLimitSec
            ? Math.round(stageDef.timeLimitSec * cfg.timeMultiplier)
            : null;

      const snake = INITIAL_SNAKE.map((p) => ({ ...p }));
      const blocked = collectBlockedKeys(snake, walls, obstacles, portal);
      const firstFood = spawnFood(blocked, 'standard', performance.now());

      renderStateRef.current = {
        snake,
        prevSnake: snake.map((p) => ({ ...p })),
        direction: { ...INITIAL_DIRECTION },
        food: firstFood,
        bonusFood: null,
        walls,
        obstacles,
        portal,
        portalUnlocked: false,
        wrapAround,
        showGrid: settingsRef.current.showGrid,
        frostActive: false,
        ripples: [],
        particles: [],
        floatingTexts: [],
        interp: 1,
      };

      obstacleTimersRef.current = {};
      inputQueueRef.current = [];
      accumulatorRef.current = 0;
      frostUntilRef.current = 0;
      portalUnlockedRef.current = false;
      scoreRef.current = 0;
      foodEatenRef.current = 0;
      timeLeftRef.current = initialTimer;

      setScore(0);
      setFoodEaten(0);
      setSpeedLevel(1);
      setFrostRemaining(0);
      setPortalUnlocked(false);
      setTimeLeft(initialTimer);
      setToast(null);
      setScreen('game');
      screenRef.current = 'game';
      setPlayStatus('countdown');
      playStatusRef.current = 'countdown';
      setCountdownVal(3);

      if (settingsRef.current.sfxEnabled) playCountdownSfx(false);

      const stepCountdown = (n: number) => {
        countdownTimerRef.current = window.setTimeout(() => {
          if (screenRef.current !== 'game') return;
          if (n > 1) {
            setCountdownVal(n - 1);
            if (settingsRef.current.sfxEnabled) playCountdownSfx(false);
            stepCountdown(n - 1);
          } else {
            setCountdownVal(0);
            if (settingsRef.current.sfxEnabled) playCountdownSfx(true);
            accumulatorRef.current = 0;
            lastFrameRef.current = performance.now();
            setPlayStatus('playing');
            playStatusRef.current = 'playing';
          }
        }, 560);
      };
      stepCountdown(3);
    },
    [clearCountdown],
  );

  // Move snake one discrete step
  const stepSimulation = useCallback(
    (now: number) => {
      const rs = renderStateRef.current;

      // Consume next buffered valid direction
      const queue = inputQueueRef.current;
      while (queue.length > 0) {
        const candidate = queue.shift()!;
        const cur = rs.direction;
        if (candidate.x !== -cur.x || candidate.y !== -cur.y) {
          rs.direction = candidate;
          break;
        }
      }

      rs.prevSnake = rs.snake.map((p) => ({ ...p }));
      const head = rs.snake[0];
      let nx = head.x + rs.direction.x;
      let ny = head.y + rs.direction.y;

      if (rs.wrapAround) {
        nx = (nx + GRID_SIZE) % GRID_SIZE;
        ny = (ny + GRID_SIZE) % GRID_SIZE;
      } else if (nx < 0 || nx >= GRID_SIZE || ny < 0 || ny >= GRID_SIZE) {
        finishRun('gameover', 'Hit the arena wall');
        return;
      }

      // Check static wall collision
      if (rs.walls.some((w) => w.x === nx && w.y === ny)) {
        finishRun('gameover', 'Crashed into a barrier wall');
        return;
      }

      // Check moving obstacle collision
      for (const obs of rs.obstacles) {
        if ((obs.cells ?? []).some((c) => c.x === nx && c.y === ny)) {
          finishRun('gameover', 'Hit a moving sentinel');
          return;
        }
      }

      // Check food hits
      const hitStandard = rs.food && rs.food.x === nx && rs.food.y === ny;
      const hitBonus = rs.bonusFood && rs.bonusFood.x === nx && rs.bonusFood.y === ny;

      // Check self collision (tail moves out if not growing)
      const growing = Boolean(hitStandard);
      const bodyLimit = growing ? rs.snake.length : rs.snake.length - 1;
      for (let i = 0; i < bodyLimit; i++) {
        if (rs.snake[i].x === nx && rs.snake[i].y === ny) {
          finishRun('gameover', 'Ran into your own tail');
          return;
        }
      }

      const nextSnake: Point[] = [{ x: nx, y: ny }, ...rs.snake];
      if (!growing) nextSnake.pop();

      const applyFoodEffect = (item: FoodItem) => {
        scoreRef.current += item.points;
        setScore(scoreRef.current);

        const fxColor =
          item.type === 'golden'
            ? '#fbbf24'
            : item.type === 'frost'
              ? '#22d3ee'
              : item.type === 'shrink'
                ? '#c084fc'
                : '#f472b6';

        rs.ripples.push({ x: item.x, y: item.y, color: fxColor, born: now });
        emitBurst(item.x, item.y, fxColor, item.type === 'standard' ? 9 : 14);
        rs.floatingTexts.push({
          x: item.x,
          y: item.y,
          text:
            item.type === 'frost'
              ? `+${item.points} SLOW`
              : item.type === 'shrink'
                ? `+${item.points} TRIM`
                : `+${item.points}`,
          color: fxColor,
          born: now,
          ttl: 720,
        });

        if (item.type === 'golden') {
          if (settingsRef.current.sfxEnabled) playBonusSfx();
        } else if (item.type === 'frost') {
          if (settingsRef.current.sfxEnabled) playFrostSfx();
          frostUntilRef.current = now + 5000;
          rs.frostActive = true;
          showToast('Frost active — speed slowed for 5s', 1800);
        } else if (item.type === 'shrink') {
          if (settingsRef.current.sfxEnabled) playShrinkSfx();
          if (nextSnake.length > 3) {
            nextSnake.splice(Math.max(3, nextSnake.length - 2));
          }
          showToast('Tail trimmed by 2 segments', 1600);
        } else {
          if (settingsRef.current.sfxEnabled) playEatSfx();
        }
      };

      if (hitStandard && rs.food) {
        applyFoodEffect(rs.food);
        foodEatenRef.current += 1;
        setFoodEaten(foodEatenRef.current);
        setSpeedLevel(Math.floor(foodEatenRef.current / 4) + 1);

        const blocked = collectBlockedKeys(
          nextSnake,
          rs.walls,
          rs.obstacles,
          rs.portal,
          rs.bonusFood ? [{ x: rs.bonusFood.x, y: rs.bonusFood.y }] : undefined,
        );
        rs.food = spawnFood(blocked, 'standard', now);

        // Maybe spawn a bonus pickup if none is active
        if (!rs.bonusFood) {
          const chance =
            modeRef.current === 'speed' || modeRef.current === 'time-attack'
              ? Math.min(0.55, DIFFICULTIES[diffRef.current].bonusChance + 0.15)
              : DIFFICULTIES[diffRef.current].bonusChance;
          if (Math.random() < chance) {
            const roll = Math.random();
            const bType: FoodType = roll < 0.55 ? 'golden' : roll < 0.8 ? 'frost' : 'shrink';
            const blockedBonus = collectBlockedKeys(
              nextSnake,
              rs.walls,
              rs.obstacles,
              rs.portal,
              rs.food ? [{ x: rs.food.x, y: rs.food.y }] : undefined,
            );
            rs.bonusFood = spawnFood(blockedBonus, bType, now);
          }
        }
      }

      if (hitBonus && rs.bonusFood) {
        applyFoodEffect(rs.bonusFood);
        rs.bonusFood = null;
      }

      rs.snake = nextSnake;

      // Check mode/stage victory conditions
      const m = modeRef.current;
      if (m === 'maze') {
        const maze = MAZE_LEVELS.find((l) => l.id === mazeIdRef.current);
        if (maze && foodEatenRef.current >= maze.checkpointTarget) {
          finishRun('victory', `Checkpoint reached (${maze.name})`);
          return;
        }
      } else if (m === 'campaign') {
        const stage = CAMPAIGN_STAGES.find((s) => s.id === stageIdRef.current);
        if (stage) {
          if (stage.objectiveType === 'food' && foodEatenRef.current >= stage.target) {
            finishRun('victory', `Cleared ${stage.name}`);
            return;
          }
          if (stage.objectiveType === 'score' && scoreRef.current >= stage.target) {
            finishRun('victory', `Target score reached`);
            return;
          }
          if (stage.objectiveType === 'portal') {
            if (!portalUnlockedRef.current && foodEatenRef.current >= stage.target) {
              portalUnlockedRef.current = true;
              rs.portalUnlocked = true;
              setPortalUnlocked(true);
              if (settingsRef.current.sfxEnabled) playPortalUnlockSfx();
              if (rs.portal) {
                rs.ripples.push({ x: rs.portal.x, y: rs.portal.y, color: '#a3e635', born: now });
              }
              showToast('Exit Beacon unlocked! Reach the lime portal.', 2800);
            }
            if (
              portalUnlockedRef.current &&
              rs.portal &&
              nx === rs.portal.x &&
              ny === rs.portal.y
            ) {
              finishRun('victory', `Escaped through Exit Beacon`);
              return;
            }
          }
        }
      }

      if (!rs.food) {
        finishRun('victory', 'Board cleared!');
      }
    },
    [emitBurst, finishRun, showToast],
  );

  // Main requestAnimationFrame loop (fixed timestep + smooth lerp + moving obstacles + timers)
  useEffect(() => {
    let rafId = 0;
    lastFrameRef.current = performance.now();

    const loop = (now: number) => {
      const dtMs = Math.min(80, now - lastFrameRef.current);
      const dtSec = dtMs / 1000;
      lastFrameRef.current = now;

      const rs = renderStateRef.current;

      // Update visual particles & expired ripples regardless of end state
      if (rs.particles.length > 0) {
        const alive = [];
        for (const p of rs.particles) {
          p.x += p.vx * dtSec;
          p.y += p.vy * dtSec;
          p.vx *= 0.94;
          p.vy *= 0.94;
          p.life -= dtSec;
          if (p.life > 0) alive.push(p);
        }
        rs.particles = alive;
      }
      if (rs.ripples.length > 0) {
        rs.ripples = rs.ripples.filter((r) => now - r.born < 450);
      }
      if (rs.floatingTexts.length > 0) {
        rs.floatingTexts = rs.floatingTexts.filter((ft) => now - ft.born < ft.ttl);
      }

      if (screenRef.current === 'game' && playStatusRef.current === 'playing') {
        // Frost decay
        const frostActive = now < frostUntilRef.current;
        if (rs.frostActive !== frostActive) {
          rs.frostActive = frostActive;
        }
        if (frostActive) {
          setFrostRemaining(Math.max(0, (frostUntilRef.current - now) / 1000));
        } else if (frostUntilRef.current > 0) {
          frostUntilRef.current = 0;
          setFrostRemaining(0);
        }

        // Expire bonus food
        if (rs.bonusFood && rs.bonusFood.ttl && now - rs.bonusFood.spawnedAt >= rs.bonusFood.ttl) {
          rs.bonusFood = null;
        }

        // Timer countdown for Time Attack & timed Campaign stages
        if (timeLeftRef.current !== null) {
          timeLeftRef.current -= dtSec;
          setTimeLeft(Math.max(0, timeLeftRef.current));
          if (timeLeftRef.current <= 0) {
            if (modeRef.current === 'time-attack') {
              finishRun('victory', 'Time is up!');
            } else {
              finishRun('gameover', 'Time ran out');
            }
            rafId = requestAnimationFrame(loop);
            return;
          }
        }

        // Update moving obstacles independently
        for (const obs of rs.obstacles) {
          const prevAcc = (obstacleTimersRef.current[obs.id] ?? 0) + dtMs;
          if (prevAcc >= obs.speedMs) {
            obstacleTimersRef.current[obs.id] = prevAcc - obs.speedMs;
            const steps = Math.max(
              Math.abs(obs.end.x - obs.start.x),
              Math.abs(obs.end.y - obs.start.y),
            );
            if (steps > 0) {
              let nextPhase = (obs.phase ?? 0) + (obs.dir ?? 1);
              let nextDir = obs.dir ?? 1;
              if (nextPhase >= steps) {
                nextPhase = steps;
                nextDir = -1;
              } else if (nextPhase <= 0) {
                nextPhase = 0;
                nextDir = 1;
              }
              obs.phase = nextPhase;
              obs.dir = nextDir;
              obs.cells = buildObstacleCells(obs);

              // Check if obstacle swept into the snake's head
              const head = rs.snake[0];
              if (head && obs.cells.some((c) => c.x === head.x && c.y === head.y)) {
                finishRun('gameover', 'Struck by a moving sentinel');
                rafId = requestAnimationFrame(loop);
                return;
              }
            }
          } else {
            obstacleTimersRef.current[obs.id] = prevAcc;
          }
        }

        // Fixed-timestep snake movement
        const stepMs = getStepMs();
        accumulatorRef.current += dtMs;
        while (accumulatorRef.current >= stepMs && playStatusRef.current === 'playing') {
          accumulatorRef.current -= stepMs;
          stepSimulation(now);
        }
        rs.interp = Math.min(1, accumulatorRef.current / stepMs);
      } else {
        rs.interp = 1;
      }

      rafId = requestAnimationFrame(loop);
    };

    rafId = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(rafId);
  }, [finishRun, getStepMs, stepSimulation]);

  // Queue direction input (shared by keyboard, swipe, and D-pad)
  const queueDirection = useCallback((dir: Point) => {
    unlockAudio();
    if (screenRef.current !== 'game' || playStatusRef.current !== 'playing') return;
    const queue = inputQueueRef.current;
    const last = queue.length > 0 ? queue[queue.length - 1] : renderStateRef.current.direction;
    if (queue.length < 2 && (dir.x !== last.x || dir.y !== last.y)) {
      if (dir.x !== -last.x || dir.y !== -last.y) {
        queue.push(dir);
      }
    }
  }, []);

  const togglePause = useCallback(() => {
    if (screenRef.current !== 'game') return;
    if (playStatusRef.current === 'playing') {
      if (settingsRef.current.sfxEnabled) playPauseSfx();
      setPlayStatus('paused');
      playStatusRef.current = 'paused';
    } else if (playStatusRef.current === 'paused') {
      if (settingsRef.current.sfxEnabled) playUiClickSfx();
      lastFrameRef.current = performance.now();
      setPlayStatus('playing');
      playStatusRef.current = 'playing';
    }
  }, []);

  const returnToMenu = useCallback(() => {
    clearCountdown();
    clickSfx();
    setScreen('menu');
    screenRef.current = 'menu';
    setToast(null);
  }, [clearCountdown, clickSfx]);

  // Keyboard bindings (Arrows, WASD, Space, Esc, Enter)
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      if (target && (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA')) return;

      const key = e.key.toLowerCase();

      if (screenRef.current !== 'game') {
        if (key === 'enter' && screenRef.current === 'menu') {
          e.preventDefault();
          startRun();
        } else if (key === 'escape' && screenRef.current !== 'menu') {
          e.preventDefault();
          returnToMenu();
        }
        return;
      }

      if (key === 'arrowup' || key === 'w') {
        e.preventDefault();
        queueDirection({ x: 0, y: -1 });
      } else if (key === 'arrowdown' || key === 's') {
        e.preventDefault();
        queueDirection({ x: 0, y: 1 });
      } else if (key === 'arrowleft' || key === 'a') {
        e.preventDefault();
        queueDirection({ x: -1, y: 0 });
      } else if (key === 'arrowright' || key === 'd') {
        e.preventDefault();
        queueDirection({ x: 1, y: 0 });
      } else if (key === ' ') {
        e.preventDefault();
        if (playStatusRef.current === 'playing' || playStatusRef.current === 'paused') {
          togglePause();
        } else if (playStatusRef.current === 'gameover' || playStatusRef.current === 'victory') {
          startRun();
        }
      } else if (key === 'escape') {
        e.preventDefault();
        if (playStatusRef.current === 'playing' || playStatusRef.current === 'paused') {
          togglePause();
        } else {
          returnToMenu();
        }
      } else if (key === 'enter') {
        if (playStatusRef.current === 'gameover' || playStatusRef.current === 'victory') {
          e.preventDefault();
          startRun();
        } else if (playStatusRef.current === 'paused') {
          e.preventDefault();
          togglePause();
        }
      }
    };

    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [queueDirection, returnToMenu, startRun, togglePause]);

  const handleResetProgress = useCallback(() => {
    const fresh = resetAllProgress(true);
    progressRef.current = fresh;
    setProgress(fresh);
    setActiveMazeId(1);
    setActiveStageId(1);
    showToast('Progress cleared', 1800);
  }, [showToast]);

  const handlePlayFromMenu = useCallback(() => {
    if (mode === 'campaign') {
      startRun('campaign', activeMazeId, Math.min(activeStageId, progress.unlockedStage));
    } else if (mode === 'maze') {
      startRun('maze', Math.min(activeMazeId, progress.unlockedMazeLevel), activeStageId);
    } else {
      startRun(mode);
    }
  }, [activeMazeId, activeStageId, mode, progress.unlockedMazeLevel, progress.unlockedStage, startRun]);

  const activeStage = CAMPAIGN_STAGES.find((s) => s.id === activeStageId);
  const activeMaze = MAZE_LEVELS.find((m) => m.id === activeMazeId);
  const activeModeMeta = GAME_MODES.find((m) => m.id === mode) ?? GAME_MODES[0];

  const objectiveText =
    mode === 'maze' && activeMaze
      ? `${foodEaten}/${activeMaze.checkpointTarget} nodes`
      : mode === 'campaign' && activeStage
        ? activeStage.objectiveType === 'food'
          ? `${foodEaten}/${activeStage.target} nodes`
          : activeStage.objectiveType === 'score'
            ? `${score}/${activeStage.target} pts`
            : portalUnlocked
              ? 'Enter lime portal'
              : `${foodEaten}/${activeStage.target} keys`
        : mode === 'time-attack'
          ? `${foodEaten} collected`
          : `Lv.${speedLevel}`;

  const showDpad = progress.settings.touchControls === 'on' || progress.settings.touchControls === 'auto';
  const dpadVisibilityClass =
    progress.settings.touchControls === 'on'
      ? 'flex'
      : progress.settings.touchControls === 'auto'
        ? 'flex lg:hidden'
        : 'hidden';

  const hasNextCampaignStage = mode === 'campaign' && activeStageId < CAMPAIGN_STAGES.length;
  const hasNextMaze = mode === 'maze' && activeMazeId < MAZE_LEVELS.length;

  return (
    <div className="w-[min(92vw,720px)] min-h-[470px] flex flex-col font-sans text-white select-none">
      <AnimatePresence mode="wait">
        {screen === 'menu' && (
          <MainMenu
            mode={mode}
            difficulty={difficulty}
            progress={progress}
            onPlay={handlePlayFromMenu}
            onNavigate={setScreen}
            onExit={() => {
              if (onExit) onExit();
              else setScreen('menu');
            }}
            onClickSound={clickSfx}
          />
        )}

        {screen === 'modes' && (
          <ModeSelectScreen
            selectedMode={mode}
            highScores={progress.highScores}
            onSelect={(m) => {
              clickSfx();
              setMode(m);
            }}
            onBack={returnToMenu}
            onStartMode={(m) => {
              clickSfx();
              if (m === 'campaign') {
                setLevelsInitialTab('campaign');
                setScreen('levels');
              } else if (m === 'maze') {
                setLevelsInitialTab('maze');
                setScreen('levels');
              } else {
                startRun(m);
              }
            }}
          />
        )}

        {screen === 'difficulty' && (
          <DifficultySelectScreen
            selected={difficulty}
            onSelect={(d) => {
              clickSfx();
              setDifficulty(d);
            }}
            onBack={returnToMenu}
            onPlay={handlePlayFromMenu}
          />
        )}

        {screen === 'levels' && (
          <LevelsScreen
            progress={progress}
            initialTab={levelsInitialTab}
            onStartMaze={(id) => {
              clickSfx();
              startRun('maze', id, activeStageId);
            }}
            onStartStage={(id) => {
              clickSfx();
              startRun('campaign', activeMazeId, id);
            }}
            onBack={returnToMenu}
          />
        )}

        {screen === 'howto' && <HowToPlayScreen onBack={returnToMenu} />}

        {screen === 'scores' && (
          <HighScoresScreen
            progress={progress}
            onResetScores={handleResetProgress}
            onBack={returnToMenu}
          />
        )}

        {screen === 'settings' && (
          <SettingsScreen
            settings={progress.settings}
            onUpdate={updateSettings}
            onResetProgress={handleResetProgress}
            onBack={returnToMenu}
          />
        )}

        {screen === 'game' && (
          <motion.div
            key="game"
            initial={{ opacity: 0, scale: 0.985 }}
            animate={{ opacity: 1, scale: 1 }}
            exit={{ opacity: 0, scale: 0.985 }}
            transition={{ duration: 0.16, ease: [0.16, 1, 0.3, 1] }}
            className="flex flex-col sm:flex-row gap-4 items-center sm:items-stretch p-2 sm:p-3 bg-zinc-950/60 rounded-2xl"
          >
            {/* Side HUD */}
            <div className="w-full sm:w-48 shrink-0 flex flex-row sm:flex-col gap-2.5 sm:gap-3 justify-between">
              {/* Score & Best */}
              <div className="flex-1 sm:flex-none bg-black/35 border border-white/10 px-3.5 py-3 rounded-2xl flex sm:flex-col items-center justify-between sm:justify-center gap-2">
                <div className="text-left sm:text-center">
                  <p className="text-[10px] text-white/45 uppercase tracking-wider font-medium">
                    Score
                  </p>
                  <p className="text-2xl sm:text-3xl font-mono text-emerald-400 font-bold tabular-nums leading-tight">
                    {score.toString().padStart(4, '0')}
                  </p>
                </div>
                <div className="hidden sm:block w-full h-[1px] bg-white/10" />
                <div className="text-right sm:text-center flex flex-col sm:flex-row items-end sm:items-center gap-0.5 sm:gap-1.5 text-xs font-mono text-white/60 tabular-nums">
                  <Trophy className="w-3.5 h-3.5 text-purple-400 hidden sm:inline" />
                  <span>Best {(progress.highScores[mode] ?? 0).toString().padStart(4, '0')}</span>
                </div>
              </div>

              {/* Mode, Timer & Objective */}
              <div className="flex-1 sm:flex-none bg-white/[0.03] border border-white/10 px-3.5 py-3 rounded-2xl flex flex-col justify-center gap-1.5">
                <p className="text-xs font-semibold text-white truncate">
                  {mode === 'maze' && activeMaze
                    ? `Maze ${activeMaze.id}: ${activeMaze.name}`
                    : mode === 'campaign' && activeStage
                      ? `Stage ${activeStage.id}: ${activeStage.name}`
                      : activeModeMeta.label}
                </p>
                <p className="text-[11px] font-mono text-white/50 tabular-nums">
                  {DIFFICULTIES[difficulty].label} · {objectiveText}
                </p>
                {timeLeft !== null && (
                  <p
                    className={`text-lg font-mono font-bold tabular-nums leading-tight mt-0.5 ${
                      timeLeft <= 10 ? 'text-pink-400 animate-pulse' : 'text-amber-300'
                    }`}
                  >
                    {formatClock(timeLeft)}
                  </p>
                )}
                {frostRemaining > 0 && (
                  <p className="text-[11px] font-mono text-cyan-300 tabular-nums">
                    Frost {frostRemaining.toFixed(1)}s
                  </p>
                )}
              </div>

              {/* Action Buttons */}
              <div className="hidden sm:flex flex-col gap-2 mt-auto">
                <div className="grid grid-cols-2 gap-1.5">
                  <button
                    type="button"
                    onClick={togglePause}
                    disabled={playStatus === 'gameover' || playStatus === 'victory' || playStatus === 'countdown'}
                    className="flex items-center justify-center gap-1.5 py-2 px-2 rounded-xl bg-white/5 hover:bg-white/10 border border-white/10 text-xs font-medium text-white/85 disabled:opacity-40 cursor-pointer transition-colors whitespace-nowrap"
                  >
                    {playStatus === 'paused' ? <Play className="w-3.5 h-3.5" /> : <Pause className="w-3.5 h-3.5" />}
                    {playStatus === 'paused' ? 'Resume' : 'Pause'}
                  </button>
                  <button
                    type="button"
                    onClick={() => startRun()}
                    className="flex items-center justify-center gap-1.5 py-2 px-2 rounded-xl bg-white/5 hover:bg-white/10 border border-white/10 text-xs font-medium text-white/85 cursor-pointer transition-colors whitespace-nowrap"
                  >
                    <RotateCcw className="w-3.5 h-3.5" />
                    Restart
                  </button>
                </div>

                <div className="grid grid-cols-2 gap-1.5">
                  <button
                    type="button"
                    onClick={() => updateSettings({ sfxEnabled: !progress.settings.sfxEnabled })}
                    className={`flex items-center justify-center gap-1.5 py-1.5 rounded-xl border text-[11px] font-mono cursor-pointer transition-colors ${
                      progress.settings.sfxEnabled
                        ? 'bg-emerald-500/10 border-emerald-400/30 text-emerald-300'
                        : 'bg-white/[0.03] border-white/10 text-white/45'
                    }`}
                    aria-label="Toggle sound effects"
                  >
                    {progress.settings.sfxEnabled ? <Volume2 className="w-3.5 h-3.5" /> : <VolumeX className="w-3.5 h-3.5" />}
                    SFX
                  </button>
                  <button
                    type="button"
                    onClick={() => updateSettings({ musicEnabled: !progress.settings.musicEnabled })}
                    className={`flex items-center justify-center gap-1.5 py-1.5 rounded-xl border text-[11px] font-mono cursor-pointer transition-colors ${
                      progress.settings.musicEnabled
                        ? 'bg-purple-500/15 border-purple-400/35 text-purple-300'
                        : 'bg-white/[0.03] border-white/10 text-white/45'
                    }`}
                    aria-label="Toggle background music"
                  >
                    <Music className="w-3.5 h-3.5" />
                    BGM
                  </button>
                </div>

                <button
                  type="button"
                  onClick={returnToMenu}
                  className="w-full flex items-center justify-center gap-1.5 py-2 rounded-xl bg-white/[0.04] hover:bg-white/10 border border-white/10 text-xs text-white/70 hover:text-white cursor-pointer transition-colors whitespace-nowrap"
                >
                  <Home className="w-3.5 h-3.5" />
                  Main Menu
                </button>
              </div>
            </div>

            {/* Arena Column */}
            <div className="flex flex-col items-center gap-2.5 flex-1 min-w-0">
              <div
                className="relative w-full max-w-[440px] aspect-square rounded-2xl overflow-hidden border border-white/10 bg-black/50 shadow-inner"
                style={{ maxWidth: `${BOARD_PX}px` }}
              >
                <SnakeCanvas renderStateRef={renderStateRef} onSwipe={queueDirection} />

                {/* Floating notification toast */}
                <AnimatePresence>
                  {toast && playStatus === 'playing' && (
                    <motion.div
                      initial={{ opacity: 0, y: -8 }}
                      animate={{ opacity: 1, y: 0 }}
                      exit={{ opacity: 0, y: -8 }}
                      className="absolute top-3 left-1/2 -translate-x-1/2 z-20 px-3.5 py-1.5 rounded-xl bg-zinc-950/85 border border-white/15 text-[11px] font-medium text-white whitespace-nowrap shadow-lg pointer-events-none"
                    >
                      {toast}
                    </motion.div>
                  )}
                </AnimatePresence>

                {/* 3-2-1 Countdown Overlay */}
                {playStatus === 'countdown' && (
                  <div className="absolute inset-0 flex flex-col items-center justify-center bg-zinc-950/60 backdrop-blur-[2px] z-30">
                    <motion.span
                      key={countdownVal}
                      initial={{ scale: 0.7, opacity: 0 }}
                      animate={{ scale: 1, opacity: 1 }}
                      exit={{ scale: 1.2, opacity: 0 }}
                      transition={{ duration: 0.2 }}
                      className="text-6xl font-mono font-bold text-emerald-400 drop-shadow-[0_0_20px_rgba(52,211,153,0.7)]"
                    >
                      {countdownVal > 0 ? countdownVal : 'GO'}
                    </motion.span>
                    <p className="text-xs font-mono text-white/55 mt-2">
                      {mode === 'campaign' && activeStage
                        ? activeStage.subtitle
                        : mode === 'maze' && activeMaze
                          ? `Target: ${activeMaze.checkpointTarget} nodes`
                          : activeModeMeta.category}
                    </p>
                  </div>
                )}

                {/* Pause Overlay */}
                {playStatus === 'paused' && (
                  <div className="absolute inset-0 flex flex-col items-center justify-center gap-3 bg-zinc-950/75 backdrop-blur-sm z-30 p-4">
                    <h2 className="text-2xl font-bold tracking-tight text-white">Paused</h2>
                    <div className="flex flex-col gap-2 w-44">
                      <button
                        type="button"
                        onClick={togglePause}
                        className="w-full py-2.5 rounded-xl bg-emerald-400 hover:bg-emerald-300 text-zinc-950 font-bold text-xs flex items-center justify-center gap-2 cursor-pointer"
                      >
                        <Play className="w-3.5 h-3.5 fill-current" />
                        Resume
                      </button>
                      <button
                        type="button"
                        onClick={() => startRun()}
                        className="w-full py-2 rounded-xl bg-white/10 hover:bg-white/15 text-white text-xs font-medium cursor-pointer"
                      >
                        Restart
                      </button>
                      <button
                        type="button"
                        onClick={returnToMenu}
                        className="w-full py-2 rounded-xl bg-white/5 hover:bg-white/10 text-white/75 text-xs font-medium cursor-pointer"
                      >
                        Main Menu
                      </button>
                    </div>
                  </div>
                )}

                {/* Game Over / Victory Overlay */}
                {(playStatus === 'gameover' || playStatus === 'victory') && (
                  <motion.div
                    initial={{ opacity: 0 }}
                    animate={{ opacity: 1 }}
                    className="absolute inset-0 flex flex-col items-center justify-center gap-3 bg-zinc-950/85 backdrop-blur-sm z-30 p-5 text-center"
                  >
                    <h2
                      className={`text-2xl sm:text-3xl font-bold tracking-tight ${
                        playStatus === 'victory' ? 'text-lime-400' : 'text-pink-400'
                      }`}
                    >
                      {lastRunMeta.campaignAllCleared
                        ? 'Campaign Complete!'
                        : playStatus === 'victory'
                          ? 'Victory!'
                          : 'Game Over'}
                    </h2>

                    <p className="text-xs text-white/60 max-w-xs">{lastRunMeta.reason}</p>

                    {lastRunMeta.stars > 0 && (
                      <div className="flex items-center gap-1" aria-label={`${lastRunMeta.stars} stars earned`}>
                        {[1, 2, 3].map((n) => (
                          <Star
                            key={n}
                            className={`w-6 h-6 transition-transform ${
                              n <= lastRunMeta.stars
                                ? 'text-amber-400 fill-amber-400 scale-110'
                                : 'text-white/20'
                            }`}
                          />
                        ))}
                      </div>
                    )}

                    <div className="font-mono text-sm text-white/90 tabular-nums">
                      Score <span className="text-emerald-400 font-bold">{score}</span>
                      <span className="text-white/35"> · </span>
                      Nodes <span className="text-white font-semibold">{foodEaten}</span>
                      {lastRunMeta.isNewBest && (
                        <span className="block text-xs text-amber-300 mt-1">New High Score</span>
                      )}
                    </div>

                    {lastRunMeta.newBadges.length > 0 && (
                      <div className="flex flex-wrap items-center justify-center gap-2 text-[11px] text-amber-200">
                        <Award className="w-3.5 h-3.5 text-amber-400" />
                        <span>
                          Unlocked:{' '}
                          {lastRunMeta.newBadges
                            .map((id) => BADGES.find((b) => b.id === id)?.name ?? id)
                            .join(', ')}
                        </span>
                      </div>
                    )}

                    <div className="flex flex-wrap items-center justify-center gap-2 pt-2">
                      {playStatus === 'victory' && hasNextCampaignStage && (
                        <button
                          type="button"
                          onClick={() => startRun('campaign', activeMazeId, activeStageId + 1)}
                          className="px-4 py-2 rounded-xl bg-lime-400 hover:bg-lime-300 text-zinc-950 font-bold text-xs flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
                        >
                          Next Stage
                          <ArrowRight className="w-3.5 h-3.5" />
                        </button>
                      )}
                      {playStatus === 'victory' && hasNextMaze && (
                        <button
                          type="button"
                          onClick={() => startRun('maze', activeMazeId + 1, activeStageId)}
                          className="px-4 py-2 rounded-xl bg-purple-400 hover:bg-purple-300 text-zinc-950 font-bold text-xs flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
                        >
                          Next Maze
                          <ArrowRight className="w-3.5 h-3.5" />
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={() => startRun()}
                        className="px-4 py-2 rounded-xl bg-emerald-400 hover:bg-emerald-300 text-zinc-950 font-bold text-xs flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
                      >
                        <RotateCcw className="w-3.5 h-3.5" />
                        Play Again
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          if (mode === 'campaign' || mode === 'maze') {
                            setLevelsInitialTab(mode);
                            setScreen('levels');
                          } else {
                            returnToMenu();
                          }
                        }}
                        className="px-4 py-2 rounded-xl bg-white/10 hover:bg-white/15 text-white text-xs font-medium flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
                      >
                        {mode === 'campaign' || mode === 'maze' ? (
                          <>
                            <Layers className="w-3.5 h-3.5" />
                            Stages
                          </>
                        ) : (
                          <>
                            <Home className="w-3.5 h-3.5" />
                            Menu
                          </>
                        )}
                      </button>
                    </div>
                  </motion.div>
                )}
              </div>

              {/* Compact Mobile Toolbar */}
              <div className="flex sm:hidden items-center justify-center gap-2 w-full">
                <button
                  type="button"
                  onClick={togglePause}
                  className="px-3 py-1.5 rounded-xl bg-white/5 border border-white/10 text-xs flex items-center gap-1.5 cursor-pointer"
                >
                  {playStatus === 'paused' ? <Play className="w-3.5 h-3.5" /> : <Pause className="w-3.5 h-3.5" />}
                  {playStatus === 'paused' ? 'Resume' : 'Pause'}
                </button>
                <button
                  type="button"
                  onClick={() => startRun()}
                  className="px-3 py-1.5 rounded-xl bg-white/5 border border-white/10 text-xs flex items-center gap-1.5 cursor-pointer"
                >
                  <RotateCcw className="w-3.5 h-3.5" />
                  Restart
                </button>
                <button
                  type="button"
                  onClick={returnToMenu}
                  className="px-3 py-1.5 rounded-xl bg-white/5 border border-white/10 text-xs flex items-center gap-1.5 cursor-pointer"
                >
                  <Home className="w-3.5 h-3.5" />
                  Menu
                </button>
              </div>

              {/* Touch D-Pad Controls */}
              {showDpad && (
                <div className={`${dpadVisibilityClass} flex-col items-center gap-1.5 pt-1`}>
                  <button
                    type="button"
                    aria-label="Move up"
                    onClick={() => queueDirection({ x: 0, y: -1 })}
                    className="w-11 h-11 rounded-xl bg-white/10 active:bg-emerald-400 active:text-zinc-950 border border-white/15 flex items-center justify-center cursor-pointer"
                  >
                    <ChevronUp className="w-5 h-5" />
                  </button>
                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      aria-label="Move left"
                      onClick={() => queueDirection({ x: -1, y: 0 })}
                      className="w-11 h-11 rounded-xl bg-white/10 active:bg-emerald-400 active:text-zinc-950 border border-white/15 flex items-center justify-center cursor-pointer"
                    >
                      <ChevronLeft className="w-5 h-5" />
                    </button>
                    <button
                      type="button"
                      aria-label="Move down"
                      onClick={() => queueDirection({ x: 0, y: 1 })}
                      className="w-11 h-11 rounded-xl bg-white/10 active:bg-emerald-400 active:text-zinc-950 border border-white/15 flex items-center justify-center cursor-pointer"
                    >
                      <ChevronDown className="w-5 h-5" />
                    </button>
                    <button
                      type="button"
                      aria-label="Move right"
                      onClick={() => queueDirection({ x: 1, y: 0 })}
                      className="w-11 h-11 rounded-xl bg-white/10 active:bg-emerald-400 active:text-zinc-950 border border-white/15 flex items-center justify-center cursor-pointer"
                    >
                      <ChevronRight className="w-5 h-5" />
                    </button>
                  </div>
                </div>
              )}
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}

export default memo(SnakeGame);
